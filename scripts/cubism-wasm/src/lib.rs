//! Single-model, allocation-free frame bridge for the bundled Siyeon puppet.
use ayatsuri_core::Puppet;
use std::cell::RefCell;

const STRIDE: usize = 6;
const PARAMETERS: [&str; 9] = [
    "ParamPose", "ParamBreath", "ParamBodyAngleZ", "ParamAngleZ", "ParamAngleY",
    "ParamArm", "ParamHairFront", "ParamEyeLOpen", "ParamEyeROpen",
];

struct Player {
    model: Puppet,
    controls: [usize; 9],
    packed: Vec<f32>,
}

thread_local! {
    static BYTES: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
    static PLAYER: RefCell<Option<Player>> = const { RefCell::new(None) };
}

#[unsafe(no_mangle)]
pub extern "C" fn reserve(length: usize) -> *mut u8 {
    BYTES.with_borrow_mut(|buf| {
        buf.clear();
        if length == 0 || length > 16 * 1024 * 1024 {
            return std::ptr::null_mut();
        }
        buf.resize(length, 0);
        buf.as_mut_ptr()
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn load() -> u32 {
    PLAYER.set(None);
    let bytes = BYTES.take();
    let Ok(model) = ayatsuri_import::from_moc3(&bytes) else { return 0 };
    drop(bytes);
    let mut controls = [0; 9];
    for (slot, id) in controls.iter_mut().zip(PARAMETERS) {
        let Some(index) = model.parameters.iter().position(|p| p.id == id) else { return 0 };
        *slot = index;
    }
    let stage = model.canvas;
    if !(stage.width > 0.0 && stage.height > 0.0 && stage.pixels_per_unit > 0.0) {
        return 0;
    }
    let count: usize = model.art_meshes.iter().map(|m| m.indices.len()).sum();
    if count == 0 || count > 1_000_000 || model.art_meshes.iter().any(|m| {
        m.indices.len() % 3 != 0 || !m.masks.is_empty() ||
        m.uvs.len() != m.vertex_count as usize * 2 ||
        m.indices.iter().any(|i| u32::from(*i) >= m.vertex_count)
    }) {
        return 0;
    }
    PLAYER.set(Some(Player {
        model: Puppet::new(model),
        controls,
        packed: Vec::with_capacity(count * STRIDE),
    }));
    1
}

// The atlas and model both use a top-left origin after decoding. Unroll the
// mesh indices once per frame into a stream the host can hand to WebGL.
#[unsafe(no_mangle)]
pub extern "C" fn frame(
    pose: f32, breath: f32, body_z: f32, head_z: f32, head_y: f32,
    arm: f32, hair: f32, eye_l: f32, eye_r: f32,
) -> usize {
    PLAYER.with_borrow_mut(|player| {
        let Some(p) = player else { return 0 };
        p.packed.clear();
        let params = [pose, breath, body_z, head_z, head_y, arm, hair, eye_l, eye_r];
        for (index, value) in p.controls.into_iter().zip(params) {
            if !value.is_finite() { return 0 }
            p.model.set_value(index, value);
        }
        p.model.update();
        let c = p.model.model().canvas;
        let (sx, sy) = (512.0 / c.width, 768.0 / c.height);
        let mut meshes = 0;
        for draw in p.model.drawables() {
            if draw.opacity <= 0.0 || draw.indices.is_empty() { continue }
            let opacity = draw.opacity.min(1.0);
            for &vertex in draw.indices {
                let i = usize::from(vertex) * 2;
                p.packed.extend_from_slice(&[
                    (draw.positions[i] * c.pixels_per_unit + c.origin_x) * sx,
                    (draw.positions[i+1] * c.pixels_per_unit + c.origin_y) * sy,
                    draw.uvs[i], draw.uvs[i+1], opacity, draw.texture as f32,
                ]);
            }
            meshes += 1;
        }
        meshes
    })
}

#[unsafe(no_mangle)]
pub extern "C" fn data() -> *const f32 {
    PLAYER.with_borrow(|p| p.as_ref().map_or(std::ptr::null(), |p| p.packed.as_ptr()))
}

#[unsafe(no_mangle)]
pub extern "C" fn vertices() -> usize {
    PLAYER.with_borrow(|p| p.as_ref().map_or(0, |p| p.packed.len() / STRIDE))
}

// Retain third-party notices when the generated module is copied into the APK.
static LICENSES: &[u8] = include_bytes!("../NOTICES.txt");
#[unsafe(no_mangle)]
pub extern "C" fn notices() -> *const u8 { LICENSES.as_ptr() }
#[unsafe(no_mangle)]
pub extern "C" fn notices_len() -> usize { LICENSES.len() }
