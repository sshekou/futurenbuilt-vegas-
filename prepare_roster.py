from pathlib import Path
import json,re,shutil,hashlib
source=Path('/workspace/shared/futurebuilt-roster.json')
data=json.loads(source.read_text())
assets=Path('dist/assets/attendees');assets.mkdir(parents=True,exist_ok=True)
copied={}
def asset(path,prefix):
 if not path:return None
 p=Path(path)
 if not p.is_file():raise ValueError('Verified asset path is missing: '+str(p))
 key=hashlib.sha256(p.read_bytes()).hexdigest()
 if key in copied:return copied[key]
 suffix=p.suffix.lower()
 if suffix not in ['.jpg','.jpeg','.png','.webp','.svg','.avif','.gif']:raise ValueError('Unsupported asset format: '+str(p))
 target=assets/(prefix+'-'+key[:12]+suffix)
 shutil.copyfile(p,target)
 copied[key]='assets/attendees/'+target.name
 return copied[key]
attendees=[]
for a in data['attendees']:
 attendees.append({'name':a['name'],'company':a.get('company') or '', 'role':a.get('role'), 'photo':asset(a.get('photoPath'),'portrait'), 'logo':asset(a.get('companyLogoPath'),'company'), 'status':a['status']})
out={'snapshotAt':data['snapshotAt'],'event':data['event'],'attendees':attendees,'unnamedSeats':data.get('counts',{}).get('unnamedSeats',0)}
Path('dist/roster.js').write_text('window.FUTUREBUILT_ROSTER = '+json.dumps(out,ensure_ascii=False)+';\n')
print(json.dumps({'people':len(attendees),'registered':sum(a['status']=='registered' for a in attendees),'photos':sum(bool(a['photo']) for a in attendees),'logos':sum(bool(a['logo']) for a in attendees),'assets':len(copied)}))
