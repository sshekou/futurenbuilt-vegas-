from pathlib import Path
import re,json,hashlib
src=Path('/workspace/shared/futurebuilt/FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_text()
out=Path('dist'); (out/'downloads').mkdir(exist_ok=True)
parts=re.split(r'(?=^Campaign \d:)',src,flags=re.M)
header=parts[0]
slugs=['moving-home','sell-or-rent','inherited-home','self-managing','changing-manager']
days=[[0,3,7,12,20,30],[0,4,9,16,24,35],[0,7,17,30,45,65],[0,4,9,16,24,35],[0,4,9,16,24,35]]
campaigns=[]
for i,part in enumerate(parts[1:]):
 title=part.splitlines()[0].split(': ',1)[1]
 labels=re.split(r'^Email (\d\.\d)\n',part,flags=re.M)
 meta=labels[0]
 def val(label): return re.search(re.escape(label)+r': (.*)',meta).group(1)
 emails=[]
 for j in range(1,len(labels),2):
  raw=labels[j+1].strip('\n')
  subject,body=raw.split('\n\n',1)
  emails.append({'id':labels[j],'subject':subject.removeprefix('Subject: '),'body':body,'text':raw,'day':days[i][len(emails)]})
 assert len(emails)==6
 filename=f'FutureBuilt_Campaign_{i+1}_{slugs[i]}.txt'
 (out/'downloads'/filename).write_text(header+part)
 campaigns.append({'id':i,'title':title,'audience':val('Intended audience'),'entry':val('Entry trigger'),'cadence':val('Suggested cadence'),'exit':val('Pause and exit rules'),'emails':emails,'file':filename})
(out/'downloads/FutureBuilt_Owner_Lead_Email_Campaigns.txt').write_text(src)
assert (out/'downloads/FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_bytes()==Path('/workspace/shared/futurebuilt/FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_bytes()
(out/'campaigns.js').write_text('window.FUTUREBUILT = '+json.dumps({'campaigns':campaigns,'operator':header},ensure_ascii=False)+';\n')
print(json.dumps({'campaigns':len(campaigns),'emails':sum(len(x['emails']) for x in campaigns),'source_sha256':hashlib.sha256(src.encode()).hexdigest(),'downloads':len(list((out/'downloads').glob('*.txt')))}))
