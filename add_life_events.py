from pathlib import Path
import json,shutil
root=Path('/workspace/shared/futurebuilt')
c=json.loads((root/'FutureBuilt_Life_Events_Campaign_6.json').read_text());p=json.loads((root/'FutureBuilt_Life_Events_Persona.json').read_text())
c['id']=5;c['file']='FutureBuilt_Campaign_6_life-events.txt'
segment={'short':'Life Events','title':'Navigating life events','sub':'Practical support, at their pace.','quote':'“'+p['possibleThoughts'][0]+'”','pains':p['issues'],'channels':['Owner-initiated property inquiries','Permission-based introductions','Educational property-options content'],'offer':'A practical property-support conversation','trigger':'The owner asks for practical property help, chooses the timing, and agrees to follow-up. No private life event is inferred.','situation':'owners who want practical property support during a life transition','problem':'keeping property responsibilities organized while plans change','channel':'owner-initiated inquiries and permission-based introductions','invitation':'a practical property-support conversation'}
persona={'name':'Life Events','image':'life-events-separation.png','alt':'Two adults seated apart with separate paperwork, house keys, and two wedding rings between them','who':p['summary']+' '+p['examples'],'thinking':p['possibleThoughts'],'challenges':p['challenges'],'positioning':' '.join(p['servicePositioning']),'say':'“We can keep the conversation focused on the property, the support you want, and the pace that works for you.”','safety':p['permissionAndSafety']}
old=(root/'FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_text();full=(root/'FutureBuilt_Owner_Lead_Email_Campaigns_36.txt').read_text();assert old[old.index('Campaign 1:'):].strip() in full
operator=old.split('Campaign 1:')[0].replace('Five situation-based campaigns, six emails each.','Six situation-based campaigns, six emails each.')
lifeNote=full.split('Life Events operator note\n\n',1)[1].split('\n\nCampaign 6:',1)[0]
operator+='Life Events operator note\n\n'+lifeNote+'\n\n'
Path('dist/life-events.js').write_text('window.FUTUREBUILT_LIFE_EVENTS = '+json.dumps({'segment':segment,'persona':persona},ensure_ascii=False)+';\nwindow.FUTUREBUILT.campaigns.push('+json.dumps(c,ensure_ascii=False)+');\nwindow.FUTUREBUILT.operator = '+json.dumps(operator,ensure_ascii=False)+';\n')
Path('dist/downloads/'+c['file']).write_text(operator+(root/'FutureBuilt_Life_Events_Campaign_6.txt').read_text())
shutil.copyfile(root/'FutureBuilt_Owner_Lead_Email_Campaigns_36.txt','dist/downloads/FutureBuilt_Owner_Lead_Email_Campaigns_36.txt')
for e in c['emails']:assert e['text'] in full
assert Path('dist/downloads/FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_bytes()==(root/'FutureBuilt_Owner_Lead_Email_Campaigns.txt').read_bytes()
print(json.dumps({'addedEmails':len(c['emails']),'total':36,'original30ByteIdentical':True,'fullPackMatchesWriter':True}))
