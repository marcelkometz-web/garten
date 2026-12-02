export function normalizeLayout(value={}) {
  const integer=(n,min,max)=>{if(!Number.isInteger(n)||n<min||n>max)throw new Error('Ungültige Maße oder Positionen im Lageplan.');return n;};
  const width_cm=integer(value.width_cm??2000,50,50000),length_cm=integer(value.length_cm??3000,50,50000);
  const features=value.features??[];
  if(!Array.isArray(features)||features.length>50)throw new Error('Zu viele Elemente im Lageplan.');
  return {width_cm,length_cm,features:features.map((feature,index)=>{
    if(!feature||typeof feature.label!=='string'||feature.label.length>80||!['path','building','tree','lawn','other'].includes(feature.kind))throw new Error('Ungültiges Element im Lageplan.');
    return {id:String(index),label:feature.label,kind:feature.kind,x_cm:integer(feature.x_cm,0,50000),y_cm:integer(feature.y_cm,0,50000),width_cm:integer(feature.width_cm,10,50000),length_cm:integer(feature.length_cm,10,50000),rotation_deg:integer(feature.rotation_deg??0,0,359)};
  })};
}
export function normalizeLayoutPositions(positions,beds) {
  if(!Array.isArray(positions)||positions.length>1000)throw new Error('Ungültige Beetpositionen.');
  const allowed=new Set(beds.map(b=>b.id)),seen=new Set();
  return positions.map(p=>{
    if(!allowed.has(p.bed_id)||seen.has(p.bed_id))throw new Error('Der Plan enthält unbekannte oder doppelte Beete.');seen.add(p.bed_id);
    for(const key of ['x_cm','y_cm'])if(!Number.isInteger(p[key])||p[key]<0||p[key]>50000)throw new Error('Ungültige Beetposition.');
    for(const key of ['width_cm','length_cm'])if(!Number.isInteger(p[key])||p[key]<10||p[key]>10000)throw new Error('Ungültige Beetmaße.');
    if(!Number.isInteger(p.rotation_deg??0)||(p.rotation_deg??0)<0||(p.rotation_deg??0)>359)throw new Error('Ungültige Beetausrichtung.');
    return {bed_id:p.bed_id,x_cm:p.x_cm,y_cm:p.y_cm,width_cm:p.width_cm,length_cm:p.length_cm,rotation_deg:p.rotation_deg??0};
  });
}

