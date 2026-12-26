import json,sys
t=open(sys.argv[1]).read();h,b=t.split('\n',1);d=json.loads(b)
print(d.get('procName'),d.get('exception'),d.get('termination'),d.get('asi'))
im=d['usedImages'];th=d['threads'][d.get('faultingThread',0)]
for f in th['frames'][:30]:print('  ',im[f['imageIndex']].get('name'),f.get('symbol'),f.get('symbolLocation'))
