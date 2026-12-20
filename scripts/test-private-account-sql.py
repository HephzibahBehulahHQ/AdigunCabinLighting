"""Actual PostgreSQL policy test in a disposable, network-isolated container."""
import pathlib,subprocess,time
root=pathlib.Path(__file__).resolve().parents[1]
name='cabin-account-isolation'
image='postgres:16-alpine@sha256:e7642ac3e515e24afb33f63eb6a21f3326e4c0ae6110129f5ef206ee48502c93'
base=['docker','--host=unix:///var/run/docker.sock']
def run(args,**kw):return subprocess.run(base+args,check=True,**kw)
run(['run','--rm','--detach','--name',name,'--network','none','--memory','256m','--cpus','1','--tmpfs','/var/lib/postgresql/data:rw','-e','POSTGRES_PASSWORD=disposable-test-only',image],stdout=subprocess.DEVNULL)
try:
 for _ in range(60):
  if subprocess.run(base+['exec',name,'pg_isready','-U','postgres'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL).returncode==0:break
  time.sleep(0.5)
 else:raise RuntimeError('PostgreSQL readiness timeout')
 for folder in ['supabase/migrations','tests']:run(['exec',name,'mkdir','-p','/work/'+folder])
 for p in ['supabase/migrations/202611220001_adiguncabinlighting_product_accounts.sql','supabase/migrations/DRAFT_20261220_private_workspaces.sql','tests/private-workspaces.sql']:run(['cp',str(root/p),name+':/work/'+p])
 run(['exec',name,'psql','-U','postgres','-v','ON_ERROR_STOP=1','-f','/work/tests/private-workspaces.sql'])
finally:run(['stop',name],stdout=subprocess.DEVNULL)
