const test=require('node:test');
const assert=require('node:assert/strict');
const Backup=require('../public/my-workout/backup-store.js');
const store=values=>{const map=new Map(Object.entries(values).map(([k,v])=>[k,JSON.stringify(v)]));return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),value:k=>JSON.parse(map.get(k)??'null')}};

test('backs up workout data without push tokens and merges history on restore',()=>{
  const source=store({'mt-plan':{1:{}},'mt-history-v1':{'2026-10-01':{kind:'trained'}},'mt-push-device':{token:'x'},'mt-sessions':{'w:1':{elapsed:10,startedAt:1000,rest:{}}}});
  const text=JSON.stringify(Backup.create(source,5000));
  assert.equal(text.includes('push'),false);
  const target=store({'mt-history-v1':{'2026-10-02':{kind:'skipped'}}});
  Backup.restore(target,Backup.parse(text,()=>true));
  assert.deepEqual(Object.keys(target.value('mt-history-v1')).sort(),['2026-10-01','2026-10-02']);
  assert.deepEqual(target.value('mt-sessions')['w:1'],{elapsed:4010,startedAt:null,rest:null,exerciseTimer:null});
});

test('rejects other files and invalid plans, and rolls back when storage is full',()=>{
  assert.throws(()=>Backup.parse('{x',()=>true),/não é um backup/);
  const backup=Backup.create(store({'mt-plan':{1:{}},'mt-sound':true}),1);
  assert.throws(()=>Backup.parse(JSON.stringify(backup),()=>false),/danificado/);
  const target=store({'mt-plan':{2:{}}}),write=target.setItem;
  target.setItem=(k,v)=>{if(k==='mt-sound')throw Error('full');write(k,v)};
  assert.throws(()=>Backup.restore(target,backup),/espaço/);
  assert.deepEqual(target.value('mt-plan'),{2:{}});
});
