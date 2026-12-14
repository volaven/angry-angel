use ayatsuri_core::Puppet;
use ayatsuri_format::model::*;
use ayatsuri_import::{
    Cmo3Export, ExportVersion, from_cmo3, from_moc3, from_psd, to_cmo3, to_moc3,
};
use serde_json::{Value, json};
use std::{collections::HashMap, env, error::Error, fs, path::Path};

const POSES: &[&str] = &[
    "idle",
    "question",
    "sigh",
    "contempt",
    "ignore",
    "correct",
    "encourage",
    "blush",
    "history-idle",
    "history-blush",
    "english-idle",
    "english-blush",
    "casual-idle",
    "casual-blush",
    "aerobics-idle",
    "aerobics-blush",
];
const PARAMS: [(&str, f32, f32, f32); 9] = [
    ("ParamAngleZ", -30., 30., 0.),
    ("ParamAngleY", -30., 30., 0.),
    ("ParamBodyAngleZ", -10., 10., 0.),
    ("ParamBreath", 0., 1., 0.),
    ("ParamArm", -1., 1., 0.),
    ("ParamEyeLOpen", 0., 1., 1.),
    ("ParamEyeROpen", 0., 1., 1.),
    ("ParamHairFront", -1., 1., 0.),
    ("ParamPose", 0., (POSES.len() - 1) as f32, 0.),
];
struct Character {
    name: &'static str,
    folder: &'static str,
    poses: &'static [&'static str],
    shared_arm: bool,
    ponytail: bool,
}
impl Character {
    // The idle pose of each costume supplies the pivots for all its expressions.
    fn idle_poses(&self) -> impl Iterator<Item = &'static str> {
        self.poses
            .iter()
            .copied()
            .filter(|p| *p == "idle" || p.ends_with("-idle"))
    }

    fn mesh_count(&self) -> usize {
        let outfits = self.idle_poses().count();
        let heads = self.poses.len();
        let arms = if self.shared_arm { outfits } else { heads };
        let lids = 2 * self.poses.iter().filter(|&&p| p != "sigh").count();
        outfits + heads + arms + lids + usize::from(self.ponytail)
    }

    fn parameters(&self) -> [(&'static str, f32, f32, f32); 9] {
        let mut params = PARAMS;
        params[8].2 = (self.poses.len() - 1) as f32;
        params
    }
}
fn costume(pose: &str) -> &str {
    pose.rsplit_once('-')
        .map_or("default", |(outfit, _)| outfit)
}

fn axis(parameter: u32, keys: &[f32]) -> BindingAxis {
    BindingAxis {
        parameter,
        keys: keys.to_vec(),
    }
}

fn rotation(
    model: &mut Model,
    id: &str,
    parent: Option<u32>,
    axes: Vec<BindingAxis>,
    keys: Vec<[f32; 3]>,
) -> u32 {
    let n = keys.len();
    assert_eq!(n, axes.iter().map(|a| a.keys.len()).product::<usize>());
    let index = model.deformers.len() as u32;
    model.deformers.push(Deformer {
        id: id.into(),
        parent_part: None,
        parent_deformer: parent,
        visible: true,
        enabled: true,
        binding: Binding {
            axes,
            curves: vec![],
        },
        kind: DeformerKind::Rotation(RotationData {
            base_angle: 0.,
            opacities: vec![1.; n],
            angles: keys.iter().map(|k| k[2]).collect(),
            origins_x: keys.iter().map(|k| k[0]).collect(),
            origins_y: keys.iter().map(|k| k[1]).collect(),
            scales: vec![1.; n],
            reflect_x: vec![false; n],
            reflect_y: vec![false; n],
        }),
        multiply: vec![],
        screen: vec![],
        blend_shapes: vec![],
    });
    index
}

fn rig(m: &mut Model, names: &[String], anchors: &Value, actor: &Character) {
    let c = m.canvas;
    let ppu = c.pixels_per_unit;
    eprintln!("canvas {c:?}");
    let center = [c.origin_x, c.origin_y];
    m.parameters = actor
        .parameters()
        .iter()
        .map(|&(id, min, max, default)| Parameter {
            id: id.into(),
            min,
            max,
            default,
            repeat: false,
            decimals: 3,
            blend_shape: false,
        })
        .collect();

    let body = rotation(
        m,
        "RotationTorso",
        None,
        vec![axis(2, &[-10., 0., 10.])],
        vec![[0., 0., -10.], [0., 0., 0.], [0., 0., 10.]],
    );
    let mut joints = HashMap::new();
    let mut tail = None;
    for (i, p) in actor.idle_poses().enumerate() {
        // Keep the folded forearm and the hair painted on the body aligned.
        let folded_arm = matches!(costume(p), "casual" | "aerobics");
        let limited_neck = folded_arm || actor.ponytail;
        let arm_range = if folded_arm || actor.shared_arm {
            3.
        } else {
            12.
        };
        let pitch_scale = if limited_neck { 0.16 } else { 0.4 };
        let roll_keys: &[f32] = if limited_neck {
            &[-30., -7., 0., 7., 30.]
        } else {
            &[-30., 0., 30.]
        };
        let neck_roll = |roll: f32| {
            if limited_neck {
                (roll * 4. / 7.).clamp(-4., 4.)
            } else {
                roll
            }
        };
        let anchor = |part: &str| {
            let pair = &anchors["poses"][p][part];
            [
                pair[0].as_f64().unwrap() as f32 * 2.,
                pair[1].as_f64().unwrap() as f32 * 2.,
            ]
        };
        let neck = anchor("neck");
        let shoulder = anchor("shoulder");
        let mut head_keys = vec![];
        let mut arm_keys = vec![];
        for breath in [0., 1.] {
            for pitch in [-30., 0., 30.] {
                for &roll in roll_keys {
                    head_keys.push([
                        (neck[0] - center[0]) / ppu,
                        (neck[1] - center[1] - pitch * pitch_scale - 5. * breath) / ppu,
                        neck_roll(roll),
                    ]);
                }
            }
            for angle in [-1., 0., 1.] {
                arm_keys.push([
                    (shoulder[0] - center[0]) / ppu,
                    (shoulder[1]
                        - center[1]
                        - 5. * breath * ((830. - shoulder[1]) / 360.).clamp(0., 1.))
                        / ppu,
                    angle * arm_range,
                ]);
            }
        }
        let head = rotation(
            m,
            &format!("RotationNeck_{i}"),
            Some(body),
            vec![
                axis(0, roll_keys),
                axis(1, &[-30., 0., 30.]),
                axis(3, &[0., 1.]),
            ],
            head_keys,
        );
        let arm = rotation(
            m,
            &format!("RotationArm_{i}"),
            Some(body),
            vec![axis(4, &[-1., 0., 1.]), axis(3, &[0., 1.])],
            arm_keys,
        );
        if actor.ponytail {
            // Inherit the neck pivot, optically soften the roll of the hanging hair,
            // then bend its tip independently of the red hair tie.
            let pivot = anchor("tailPivot");
            let x = (pivot[0] - neck[0]) / ppu;
            let y = (pivot[1] - neck[1]) / ppu;
            let mut keys = vec![];
            for &roll in roll_keys {
                for sway in [-1., 0., 1.] {
                    keys.push([x, y, 6. * sway - 0.8 * neck_roll(roll)]);
                }
            }
            tail = Some((
                rotation(
                    m,
                    "RotationPonytail",
                    Some(head),
                    vec![axis(7, &[-1., 0., 1.]), axis(0, roll_keys)],
                    keys,
                ),
                pivot,
            ));
        }
        joints.insert(costume(p), ((head, neck), (arm, shoulder)));
    }

    let poses = (0..actor.poses.len()).map(|i| i as f32).collect::<Vec<_>>();
    for (mesh, name) in m.art_meshes.iter_mut().zip(names) {
        let (pose, role) = name.rsplit_once('_').unwrap();
        let shared = role == "Body" || (role == "Arm" && actor.shared_arm) || role == "Tail";
        let outfit = if shared {
            pose
        } else {
            assert!(actor.poses.contains(&pose), "Unknown pose layer {name}");
            costume(pose)
        };
        let (head, arm) = joints[outfit];
        let ((joint, pivot), order, nx, ny, extra) = match role {
            "Tail" => (
                tail.expect("Tail requires tailPivot"),
                300.,
                5,
                8,
                Some(axis(7, &[-1., 0., 1.])),
            ),
            "Body" => ((body, center), 400., 6, 14, Some(axis(3, &[0., 1.]))),
            "Arm" => (arm, 500., 3, 5, None),
            "Head" => (head, 600., 6, 10, Some(axis(7, &[-1., 0., 1.]))),
            "LidL" => (head, 610., 1, 1, Some(axis(5, &[0., 1.]))),
            "LidR" => (head, 611., 1, 1, Some(axis(6, &[0., 1.]))),
            _ => panic!("Unsupported PSD layer {name}"),
        };
        mesh.id = format!("ArtMesh_{}", name.replace('-', "_"));
        mesh.parent_deformer = Some(joint);
        let mut axes = vec![axis(8, &poses)];
        let extra_keys = extra.as_ref().map(|a| a.keys.clone()).unwrap_or(vec![0.]);
        if let Some(a) = extra {
            axes.push(a)
        }
        mesh.binding = Binding {
            axes,
            curves: vec![],
        };
        mesh.draw_orders.clear();
        mesh.opacities.clear();
        assert_eq!(mesh.vertex_count, 4);
        let pos = std::mem::take(&mut mesh.positions);
        let uv = std::mem::take(&mut mesh.uvs);
        mesh.indices.clear();
        mesh.vertex_count = ((nx + 1) * (ny + 1)) as u32;
        let mut points = vec![];
        for row in 0..=ny {
            for col in 0..=nx {
                let i = col as f32 / nx as f32;
                let j = row as f32 / ny as f32;
                let x = pos[0] + i * (pos[4] - pos[0]);
                let y = pos[1] + j * (pos[5] - pos[1]);
                points.push([x * ppu + center[0], y * ppu + center[1]]);
                mesh.uvs
                    .extend([uv[0] + i * (uv[4] - uv[0]), uv[1] + j * (uv[5] - uv[1])]);
                if col < nx && row < ny {
                    let stride = nx + 1;
                    let n = row * stride + col;
                    mesh.indices
                        .extend([n, n + 1, n + stride + 1, n, n + stride + 1, n + stride]);
                }
            }
        }
        // The first axis is fastest in Cubism's keyform matrix.
        for key in extra_keys {
            for &requested in actor.poses {
                let shown = if shared {
                    costume(requested) == outfit
                } else {
                    requested == pose
                };
                let alpha = if !shown {
                    0.
                } else if role.starts_with("Lid") {
                    1. - key
                } else {
                    1.
                };
                mesh.draw_orders.push(order);
                mesh.opacities.push(alpha);
                for &[x, y] in &points {
                    let dx = if role == "Tail" {
                        -10. * key * ((y - pivot[1]) / 460.).clamp(0., 1.).powi(2)
                    } else if role == "Head" {
                        8. * key * ((y - pivot[1] - 25.) / 155.).clamp(0., 1.).powi(2)
                    } else {
                        0.
                    };
                    let dy = if role == "Body" {
                        -5. * key * ((830. - y) / 360.).clamp(0., 1.)
                    } else {
                        0.
                    };
                    mesh.positions
                        .extend([(x - pivot[0] + dx) / ppu, (y - pivot[1] + dy) / ppu]);
                }
            }
        }
    }
}

fn sample(
    m: &Model,
    pose: usize,
    eye: f32,
    change: Option<(usize, f32)>,
) -> Vec<(String, Vec<f32>)> {
    let mut p = Puppet::new(m.clone());
    let mut set = |i: usize, v| {
        p.set_value(
            m.parameters
                .iter()
                .position(|par| par.id == PARAMS[i].0)
                .unwrap(),
            v,
        )
    };
    set(8, pose as f32);
    set(5, eye);
    set(6, eye);
    if let Some((i, v)) = change {
        set(i, v)
    }
    p.update();
    let mut result = vec![];
    for d in p.drawables().filter(|d| d.opacity > 0.99) {
        assert!(d.positions.iter().all(|v| v.is_finite()));
        result.push((m.art_meshes[d.mesh].id.clone(), d.positions.to_vec()));
    }
    result.sort_by(|a, b| a.0.cmp(&b.0));
    result
}

fn validate(m: &Model, original: &Model, actor: &Character) -> f32 {
    assert_eq!(m.art_meshes.len(), actor.mesh_count());
    assert_eq!(m.parameters.len(), 9);
    assert_eq!(
        m.deformers.len(),
        1 + 2 * actor.idle_poses().count() + usize::from(actor.ponytail)
    );
    let mut max_error = 0f32;
    for (pose, name) in actor.poses.iter().enumerate() {
        let base = sample(m, pose, 1., None);
        let mut required = vec![
            format!("ArtMesh_{}_Body", costume(name)),
            format!(
                "ArtMesh_{}_Arm",
                if actor.shared_arm {
                    costume(name)
                } else {
                    *name
                }
            )
            .replace('-', "_"),
            format!("ArtMesh_{name}_Head").replace('-', "_"),
        ];
        if actor.ponytail {
            required.push("ArtMesh_default_Tail".to_string());
        }
        required.sort();
        assert!(
            base.iter().map(|(id, _)| id).eq(required.iter()),
            "wrong layers for {name}"
        );
        let mut states = vec![(0., None), (1., None)];
        for index in [0, 1, 2, 3, 4, 7] {
            for amount in [PARAMS[index].1, PARAMS[index].2] {
                states.push((0., Some((index, amount))));
                states.push((1., Some((index, amount))));
            }
        }
        for index in [5, 6] {
            let blink = sample(m, pose, 1., Some((index, 0.)));
            if *name == "sigh" {
                assert_eq!(base, blink)
            } else {
                let lid = if index == 5 { "LidL" } else { "LidR" };
                assert_eq!(blink.len(), base.len() + 1);
                assert!(blink.iter().any(|(id, _)| id.ends_with(lid)));
            }
        }
        for (eye, change) in states {
            let expected = sample(original, pose, eye, change);
            let got = sample(m, pose, eye, change);
            assert_eq!(
                got.len(),
                base.len() + if eye == 1. || *name == "sigh" { 0 } else { 2 },
                "pose {pose}, eye {eye}"
            );
            if let Some((index, v)) = change {
                if eye == 1. && v != PARAMS[index].3 {
                    assert_ne!(base, got, "{name}, {} did not move", PARAMS[index].0);
                }
            }
            for ((name, a), (id, b)) in got.into_iter().zip(expected) {
                assert_eq!(name, id);
                assert_eq!(a.len(), b.len());
                for (va, vb) in a.iter().zip(b) {
                    max_error = max_error.max((va - vb).abs() * m.canvas.pixels_per_unit);
                }
            }
        }
    }
    assert!(max_error < 1.0, "{max_error} px!");
    max_error
}

fn check_textures(
    source: &Model,
    layers: &[Vec<u8>],
    game: &Model,
    atlas: &[image::RgbaImage],
) -> Result<f64, Box<dyn Error>> {
    let mut greatest_error = 0_f64;
    // Compare premultiplied pixels in UV space, including the closed eyelids
    // invisible when the model opens. Never assume texture index == layer id.
    for mesh in &source.art_meshes {
        let packed = game
            .art_meshes
            .iter()
            .find(|node| node.id == mesh.id)
            .unwrap();
        let original = image::load_from_memory(&layers[mesh.texture as usize])?.into_rgba8();
        let target = &atlas[packed.texture as usize];
        let rect = |m: &ArtMesh, image: &image::RgbaImage| {
            let u = |i: usize| (m.uvs[i] * image.width() as f32).round() as u32;
            let v = |i: usize| (m.uvs[i] * image.height() as f32).round() as u32;
            (
                u(0),
                v(1),
                u(m.uvs.len() - 2) - u(0),
                v(m.uvs.len() - 1) - v(1),
            )
        };
        let (x, y, w, h) = rect(mesh, &original);
        let (tx, ty, tw, th) = rect(packed, target);
        assert_eq!((w, h), (tw, th), "{} UV size", mesh.id);
        let mut mass = 0u64;
        let mut diff = 0u64;
        for row in 0..h {
            for col in 0..w {
                let a = original.get_pixel(x + col, y + row).0;
                let b = target.get_pixel(tx + col, ty + row).0;
                mass += a[3] as u64;
                if a != b {
                    diff += a[3].abs_diff(b[3]) as u64 * 255;
                    for channel in 0..3 {
                        diff += (a[channel] as u64 * a[3] as u64)
                            .abs_diff(b[channel] as u64 * b[3] as u64);
                    }
                }
            }
        }
        assert!(mass > 0);
        let error = diff as f64 / (4. * 255. * mass as f64);
        assert!(error < 0.002, "{}: {error:.5} atlas mismatch", mesh.id);
        greatest_error = greatest_error.max(error);
    }
    Ok(greatest_error)
}

const MOTIONS: [&str; 8] = [
    "idle",
    "question",
    "correct",
    "sigh",
    "contempt",
    "ignore",
    "blush",
    "encourage",
];
fn check_reactions(out: &Path, actor: &Character) -> Result<usize, Box<dyn Error>> {
    for (n, name) in actor.poses.iter().enumerate() {
        let source = fs::read(out.join(format!("expressions/{name}.exp3.json")))?;
        let expression = ayatsuri_import::from_exp3(&source, name)?;
        assert_eq!(expression.params.len(), 1);
        assert_eq!(expression.params[0].id, "ParamPose");
        assert_eq!(expression.params[0].value, n as f32);
        assert_eq!(
            expression.params[0].blend,
            ayatsuri_format::ExpressionBlend::Overwrite
        );
    }
    let mut samples = 0;
    for name in MOTIONS {
        let source = fs::read(out.join(format!("motions/{name}.motion3.json")))?;
        let animation = ayatsuri_import::from_motion3(&source, name)?;
        assert_eq!(animation.looped, name == "idle");
        assert_eq!(animation.curves.len(), 8);
        for &(id, min, max, _) in &PARAMS[..8] {
            let curve = animation.curves.iter().find(|c| c.id == id).unwrap();
            assert!(curve.keys.len() >= 2, "{name} / {id}");
            assert!(curve.keys.windows(2).all(|k| k[0].time < k[1].time));
            assert!(curve.keys.iter().all(|k| (min..=max).contains(&k.value)));
            samples += curve.keys.len();
        }
    }
    Ok(samples)
}

fn main() -> Result<(), Box<dyn Error>> {
    let actor = if env::args_os().any(|x| x == "--haerin") {
        Character {
            name: "Haerin",
            folder: "haerin",
            poses: &POSES[..8],
            shared_arm: true,
            ponytail: true,
        }
    } else {
        Character {
            name: "Siyeon",
            folder: "siyeon-live2d",
            poses: POSES,
            shared_arm: false,
            ponytail: false,
        }
    };
    let name = actor.name;
    let root = Path::new(env!("CARGO_MANIFEST_DIR"))
        .join("../../assets")
        .join(actor.folder);
    let verify = env::args_os().any(|x| x == "--verify");
    let psd = env::args_os()
        .skip(1)
        .find(|x| x != "--verify" && x != "--haerin")
        .map(std::path::PathBuf::from)
        .unwrap_or(root.join(format!("psd/{name}_vector.psd")));
    let out = root.join("cubism");
    let motion_samples = check_reactions(&out, &actor)?;
    let anchors: Value = serde_json::from_slice(&fs::read(root.join("svg/manifest.json"))?)?;
    eprintln!("Importing {}", psd.display());
    let imported = from_psd(&fs::read(&psd)?)?;
    let mut model = imported.model;
    let mesh_count = actor.mesh_count();
    assert_eq!(model.art_meshes.len(), mesh_count);
    assert_eq!(imported.skipped, 0);
    rig(&mut model, &imported.mesh_names, &anchors, &actor);
    let binary = if verify {
        fs::read(out.join(format!("{name}.cmo3")))?
    } else {
        eprintln!("Exporting CMO3");
        to_cmo3(&Cmo3Export {
            name,
            model: &model,
            textures: &imported.textures,
            param_names: &model
                .parameters
                .iter()
                .map(|p| p.id.clone())
                .collect::<Vec<_>>(),
            part_names: &imported.part_names,
            mesh_names: &imported.mesh_names,
            deformer_names: &model
                .deformers
                .iter()
                .map(|d| d.id.clone())
                .collect::<Vec<_>>(),
            param_groups: &[
                ("Head".into(), vec![0, 1, 5, 6, 7]),
                ("Body".into(), vec![2, 3, 4]),
                ("Expressions".into(), vec![8]),
            ],
        })?
    };
    eprintln!("Re-reading CMO3 {} bytes", binary.len());
    let back = from_cmo3(&binary, name)?;
    eprintln!("Read back {:?}, offsets {:?}", back.within, back.off);
    assert_eq!(back.within, (mesh_count, mesh_count));
    let m = &back.imported.model;
    eprintln!(
        "Textures {}, canvas {:?}",
        back.imported.textures.len(),
        m.canvas
    );
    let cmo_err = validate(m, &model, &actor);
    let moc = if verify {
        fs::read(out.join(format!("{name}.moc3")))?
    } else {
        to_moc3(m, ExportVersion::V5_00)?
    };
    eprintln!("Re-reading MOC3 {} bytes", moc.len());
    let runtime = from_moc3(&moc)?;
    let moc_err = validate(&runtime, &model, &actor);

    fs::create_dir_all(&out)?;
    let mut images = vec![];
    let mut textures = vec![];
    let mut sizes = vec![];
    for (i, tex) in back.imported.textures.iter().enumerate() {
        let name = format!("texture_{i:02}.png");
        let image = image::load_from_memory(tex)?.into_rgba8();
        assert!(image.pixels().any(|p| p.0[3] > 0));
        sizes.push([image.width(), image.height()]);
        if verify {
            assert_eq!(&fs::read(out.join(&name))?, tex);
        }
        images.push(image);
        textures.push(name);
    }
    let texture_err = check_textures(&model, &imported.textures, &runtime, &images)?;
    let expressions = actor
        .poses
        .iter()
        .map(|name| json!({"Name":name,"File":format!("expressions/{name}.exp3.json")}))
        .collect::<Vec<_>>();
    let mut motions = json!({});
    for name in MOTIONS {
        motions[if name == "idle" { "Idle" } else { name }] =
            json!([{"File":format!("motions/{name}.motion3.json")}]);
    }
    let model3 = json!({"Version":3,"FileReferences":{"Moc":format!("{name}.moc3"),"Textures":textures,"Expressions":expressions,"Motions":motions},
        "Groups":[{"Target":"Parameter","Name":"EyeBlink","Ids":["ParamEyeLOpen","ParamEyeROpen"]}]});
    let metadata = serde_json::to_vec_pretty(&model3)?;
    if verify {
        assert_eq!(fs::read(out.join(format!("{name}.model3.json")))?, metadata);
    } else {
        fs::write(out.join(format!("{name}.cmo3")), &binary)?;
        fs::write(out.join(format!("{name}.moc3")), &moc)?;
        for (name, tex) in textures.iter().zip(&back.imported.textures) {
            fs::write(out.join(name), tex)?;
        }
        fs::write(out.join(format!("{name}.model3.json")), metadata)?;
    }
    let report = json!({"source":psd.file_name().unwrap().to_string_lossy(),"poses":actor.poses,
        "parameters":actor.parameters().map(|(id,min,max,default)|json!({"id":id,"min":min,"max":max,"default":default})),
        "meshes":runtime.art_meshes.len(),"rotationDeformers":runtime.deformers.len(),"textureSizes":sizes,
        "cmo3WithinOnePixel":back.within,"cmo3MaxVertexErrorPx":cmo_err,"moc3MaxVertexErrorPx":moc_err,
        "maxRelativePremultipliedTextureError":texture_err,
        "expressions":actor.poses.len(),"motions":MOTIONS.len(),"validatedMotionSamples":motion_samples,
        "reader":"Ayatsuri2D 8e2f6b12c3c6225f16f3dc6d6d40d7e59c490c25","officialEditorVerified":false});
    fs::write(
        out.join("validation.json"),
        serde_json::to_vec_pretty(&report)?,
    )?;
    eprintln!("Validated {report}");
    Ok(())
}
