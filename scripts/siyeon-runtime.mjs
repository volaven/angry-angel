import {copyFile,readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import sharp from 'sharp';

for(const [id,folder,name] of [['siyeon-live2d','vector','Siyeon'],['haerin','haerin','Haerin']]){
const source='assets/'+id+'/cubism';
const target='public/characters/rigs/'+folder;
const {FileReferences:{Moc,Textures}}=JSON.parse(await readFile(join(source,name+'.model3.json'),'utf8'));
await mkdir(target,{recursive:true});
await copyFile(join(source,Moc),join(target,name+'.moc3'));
const pages=[];
for(const file of Textures) {
  const name='atlas-'+pages.length+'.webp';
  // Only trim empty rows at the bottom. Normalized UVs are rescaled on upload.
  const atlas=sharp(join(source,file));
  const {width,height}=await atlas.metadata();
  if(width!==height)throw Error('This renderer expects a square master atlas');
  const a=await atlas.clone().extractChannel('alpha').raw().toBuffer();
  const last=a.findLastIndex(p=>p!==0);
  if(last<0)throw Error('Empty texture');
  const rows=Math.min(height,64*Math.ceil(((last+1)/width+16)/64));
  await atlas.extract({left:0,top:0,width,height:rows})
    .webp({quality:97,alphaQuality:100,smartSubsample:true}).toFile(join(target,name));
  pages.push(name);
}
await writeFile(join(target,'textures.json'),JSON.stringify(pages)+'\n');
}
for(const size of [180,192,512]) {
  await sharp('public/favicon.svg',{density:size*72/64}).resize(size,size).png().toFile('public/book-'+size+'.png');
}
