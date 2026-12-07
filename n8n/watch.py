import sys,time
from deploy import api
deadline=time.time()+float(sys.argv[1] if len(sys.argv)>1 else 540)
while True:
    run=api('GET','/executions?limit=50&status=running')['data']
    if not run or time.time()>deadline:
        print('still running:',[e['id'] for e in run])
        for s in ('success','error'):
            print(s,[e['id'] for e in api('GET','/executions?limit=50&status='+s)['data']])
        break
    time.sleep(15)
