const {test}=require('node:test');
const assert=require('node:assert/strict');
let database={};
global.localStorage={getItem:key=>database[key]||null,setItem:(key,value)=>database[key]=value};
const history=require('../public/my-workout/history-store.js');

test('a completed workout stores its completed date, duration and exercise snapshot',()=>{
 database={};
 history.logCompletion({finished:true,completedAt:new Date(2026,9,15,21,30).getTime(),elapsed:1540000,sets:{0:3}}, {title:'Full Body A',items:[{name:'Supino',sets:'3',reps:'8–12'}]}, 1);
 const entry=history.read()['2026-10-15'];
 assert.equal(entry.kind,'trained');
 assert.equal(entry.elapsed,1540000);
 assert.deepEqual(entry.exercises,[{name:'Supino',sets:'3',reps:'8–12',completedSets:3}]);
});

test('a completed workout keeps an optional local location within valid coordinates',()=>{
 database={};
 const completedAt=new Date(2026,9,15,21,30).getTime(),workout={title:'Full Body A',items:[]};
 history.logCompletion({finished:true,completedAt,elapsed:0,location:{latitude:-23.5505208,longitude:-46.633308,accuracy:14.7}},workout,1);
 assert.deepEqual(history.read()['2026-10-15'].location,{latitude:-23.550521,longitude:-46.633308,accuracy:15});
 history.logCompletion({finished:true,completedAt,elapsed:0,location:{latitude:100,longitude:0}},workout,1);
 assert.equal(history.read()['2026-10-15'].location,undefined);
});

test('an absence replaces only that date and limits the reason',()=>{
 database={};
 history.logAbsence('2026-10-15','Viagem', {title:'Full Body A'},1);
 const entry=history.read()['2026-10-15'];
 assert.equal(entry.kind,'skipped');
 assert.equal(entry.reason,'Viagem');
 assert.throws(()=>history.logAbsence('bad','',{title:'A'},1));
});

test('changing the mind removes only the recorded absence',()=>{
 database={};
 history.logAbsence('2026-10-15','Viagem',{title:'Full Body A'},1);
 history.logAbsence('2026-10-16','Descanso',{title:'Full Body B'},2);
 assert.equal(history.removeAbsence('2026-10-15'),true);
 assert.equal(history.read()['2026-10-15'],undefined);
 assert.equal(history.read()['2026-10-16'].reason,'Descanso');
 assert.equal(history.removeAbsence('2026-10-15'),false);
});

test('an absence never replaces a workout done on the same day',()=>{
 database={};const completedAt=new Date(2026,9,15,21).getTime(),workout={title:'A',items:[{name:'Supino',sets:'1',reps:'8'}]};
 history.logCompletion({finished:true,completedAt,elapsed:1,sets:{0:1}},workout,4);
 assert.throws(()=>history.logAbsence('2026-10-15','Cansaço',workout,4),/já tem um treino/);
 assert.equal(history.read()['2026-10-15'].kind,'trained');
 assert.equal(history.removeCompletion(completedAt+1),false);
 assert.equal(history.removeCompletion(completedAt),true);
});

test('keeps loads per set, finds the last log by name and lists the best load of each day',()=>{
 database={};const log=(d,name,sets)=>history.logCompletion({finished:true,completedAt:new Date(2026,9,d,12).getTime(),elapsed:1,sets:{0:2},log:{0:sets}},{title:'A',items:[{name,sets:'2',reps:'8'}]},1);
 log(1,'Supino reto',[{kg:40,reps:10},{kg:42.5,reps:8}]);log(8,'SUPINO  RETO',[{kg:45,reps:6},null]);
 assert.equal(history.lastLog('supino reto').date,'2026-10-08');
 assert.deepEqual(history.progress()[0].points.map(p=>p.kg),[42.5,45]);
 assert.equal(history.formatSet({kg:42.5,reps:8}),'42,5 kg × 8');
 assert.equal(history.lastLog('Remada'),null);
});
