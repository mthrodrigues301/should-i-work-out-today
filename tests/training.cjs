const test=require('node:test');
const assert=require('node:assert/strict');
const Training=require('../public/my-workout/training.js');

test('recognizes timed exercises, uses the upper end of ranges, and ignores repetition counts',()=>{
  assert.equal(Training.durationSeconds('30–45 s'),45);
  assert.equal(Training.durationSeconds('1-2 min'),120);
  assert.equal(Training.durationSeconds('30 segundos'),30);
  assert.equal(Training.durationSeconds('8–12'),0);
  assert.equal(Training.durationSeconds('90 min'),0);
});

test('counts down an exercise timer and preserves remaining time while paused',()=>{
  const timer={end:16000,remaining:10000};
  assert.equal(Training.exerciseTimeLeft(timer,11000),5000);
  timer.end=null;
  timer.remaining=5000;
  assert.equal(Training.exerciseTimeLeft(timer,20000),5000);
});

test('starts a timed series, freezes it on pause, and resumes the remaining time',()=>{
  const session={startedAt:1000,rest:null};
  const plank={reps:'30–45 s'};
  Training.syncExerciseTimer(session,plank,2,1000);
  assert.equal(session.exerciseTimer.end,46000);
  Training.pauseExerciseTimer(session,11000);
  assert.equal(session.exerciseTimer.remaining,35000);
  session.startedAt=20000;
  Training.syncExerciseTimer(session,plank,2,20000);
  assert.equal(session.exerciseTimer.end,55000);
});

test('restores the most recently used unfinished workout from this week',()=>{
  const sessions={
    '2026-10-26:1':{current:2,startedAt:null,elapsed:30000,updatedAt:10},
    '2026-10-26:3':{current:1,startedAt:1000,elapsed:0,updatedAt:20},
    '2026-10-26:4':{current:0,startedAt:null,elapsed:20000,finished:true,updatedAt:30},
    '2026-10-19:5':{current:0,startedAt:1000,elapsed:20000,updatedAt:40}
  };
  assert.equal(Training.resumeDay(sessions,'2026-10-26'),3);
  assert.equal(Training.resumeDay({},'2026-10-26'),null);
});

test('starts a rest timer after the final set when moving to another exercise',()=>{
  const items=[{name:'A',sets:'2',reps:'8'},{name:'B',sets:'1',reps:'10'}];
  const session={startedAt:1000,elapsed:0,current:0};
  let done=Training.mark(session,items,[],0,false,60,2000);
  assert.equal(session.current,0);
  assert.equal(session.rest.betweenExercises,false);
  session.rest=null;
  done=Training.mark(session,items,done,0,false,60,3000);
  assert.equal(session.current,1);
  assert.equal(session.rest.betweenExercises,true);
  assert.equal(session.rest.nextExercise,1);
  assert.equal(session.rest.seconds,60);
});

test('cycles through grouped exercises one series each, then starts the next round',()=>{
  const items=[{name:'A1',sets:'2',reps:'8',cycle:'A'},{name:'A2',sets:'2',reps:'10',cycle:'A'},{name:'B',sets:'1',reps:'12'}];
  const session={startedAt:1000,elapsed:0,current:0};
  let done=[];
  for(const expected of [1,0,1,2]){
    done=Training.mark(session,items,done,session.current,false,0,2000+done.length);
    assert.equal(session.current,expected);
    session.rest=null;
  }
  assert.deepEqual(session.sets,{0:2,1:2});
});

test('predicts the next exercise from the actual series or cycle order without changing progress',()=>{
  const items=[{name:'A1',sets:'2',reps:'8',cycle:'A'},{name:'A2',sets:'2',reps:'10',cycle:'A'},{name:'B',sets:'1',reps:'12'}];
  const session={startedAt:1000,elapsed:0,current:0,sets:{}};
  assert.equal(Training.predictNext(session,items,[],0),1);
  assert.deepEqual(session.sets,{});
  session.sets[0]=1;
  assert.equal(Training.predictNext(session,items,[],0),1);
});

test('reordering exercises keeps progress, sets, rest and timer on the same exercise',()=>{
  const items=['a','b','c','d'].map(name=>({name,sets:'3',reps:'10'}));
  for(let from=0;from<4;from++)for(let to=0;to<4;to++){
    const moved=Training.moveItem(items,from,to);
    items.forEach((item,i)=>assert.equal(moved[Training.movedIndex(i,from,to)],item));
    const t=Training.moveSession({current:1,sets:{0:3,1:2},rest:{exercise:0,nextExercise:1},exerciseTimer:{exercise:1}},from,to);
    assert.equal(moved[t.current].name,'b');
    assert.equal(t.sets[moved.indexOf(items[0])],3);
    assert.equal(t.sets[moved.indexOf(items[1])],2);
    assert.equal(moved[t.rest.exercise].name,'a');
    assert.equal(moved[t.rest.nextExercise].name,'b');
    assert.equal(moved[t.exerciseTimer.exercise].name,'b');
  }
  assert.equal(Training.movedIndex(null,0,2),null);
  assert.equal(items.map(i=>i.name).join(''),'abcd');
});

test('adjusts sets for the running session without changing the saved plan',()=>{
  const workout={title:'T',items:[{name:'A',sets:'3',reps:'8'},{name:'B',sets:'2',reps:'8'}]};
  const session={startedAt:1000,elapsed:0,current:0,sets:{0:1}};
  assert.deepEqual(Training.adjustSets(session,workout,[],0,1),[]);
  assert.equal(Training.sessionWorkout(workout,session).items[0].sets,'4');
  assert.equal(workout.items[0].sets,'3');
  Training.moveSession(session,0,1);
  assert.deepEqual(session.setTotals,{1:4});
});

test('completes an exercise when sets drop to those already done, and reopens it for an extra set',()=>{
  const workout={title:'T',items:[{name:'A',sets:'3',reps:'8'},{name:'B',sets:'2',reps:'8'}]};
  const session={startedAt:1000,elapsed:0,current:0,sets:{0:2},rest:{exercise:0,nextExercise:0,betweenExercises:false}};
  let done=Training.adjustSets(session,workout,[],0,-1);
  assert.deepEqual(done,[0]);
  assert.equal(session.current,1);
  assert.equal(session.rest.betweenExercises,true);
  done=Training.adjustSets(session,workout,done,0,1);
  assert.deepEqual(done,[]);
  assert.equal(session.current,0);
  assert.equal(session.sets[0],2);
  assert.equal(session.rest.betweenExercises,false);
});

test('finishes the workout when the last pending sets are removed and never goes below one set',()=>{
  const workout={title:'T',items:[{name:'A',sets:'2',reps:'8'}]};
  const session={startedAt:1000,elapsed:500,current:0,sets:{}};
  Training.adjustSets(session,workout,[],0,-1);
  assert.deepEqual(Training.adjustSets(session,workout,[],0,-1),[]);
  assert.equal(session.setTotals[0],1);
  Training.adjustSets(session,workout,[],0,1);
  session.sets[0]=1;
  assert.deepEqual(Training.adjustSets(session,workout,[],0,-1,3000),[0]);
  assert.equal(session.finished,true);
  assert.equal(session.elapsed,2500);
  assert.equal(session.startedAt,null);
});

test('records load per set, trims on undo and follows a reordered exercise',()=>{
  assert.deepEqual(Training.setEntry('42,5','8'),{kg:42.5,reps:8});
  assert.equal(Training.setEntry('',' '),null);
  assert.equal(Training.setEntry('1,2,3',''),null);
  const session={current:0};
  Training.recordSets(session,0,1,3,{kg:40,reps:10});
  assert.deepEqual(session.log[0],[null,{kg:40,reps:10},{kg:40,reps:10}]);
  Training.trimSets(session,0,2);
  assert.equal(session.log[0].length,2);
  Training.moveSession(session,0,1);
  assert.equal(session.log[1].length,2);
});

test('rolls over to a new day unless a workout was used in the last hours',()=>{
  const now=100*3600000;
  assert.equal(Training.shouldRollOver('2026-12-30','2026-12-30',null,now),false);
  assert.equal(Training.shouldRollOver('2026-12-30','2026-12-31',null,now),true);
  assert.equal(Training.shouldRollOver('2026-12-30','2026-12-31',{updatedAt:now-3600000},now),false);
  assert.equal(Training.shouldRollOver('2026-12-30','2026-12-31',{updatedAt:now-5*3600000},now),true);
});

test('summarizes the next set and workout progress for the rest notification',()=>{
  const items=[{name:'Supino',sets:'4',reps:'8'},{name:'Remada',sets:'1',reps:'8'}];
  assert.equal(Training.restSummary({sets:{0:2},rest:{exercise:0,nextExercise:0}},items,[]),'A seguir: Supino · série 3 de 4\n0 de 2 exercícios concluídos');
  assert.equal(Training.restSummary({sets:{0:4},rest:{exercise:0,nextExercise:1}},items,[0]),'A seguir: Remada\n1 de 2 exercícios concluídos');
  assert.equal(Training.restSummary({rest:null},items,[]),'');
});
