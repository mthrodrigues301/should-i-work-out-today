/* Pure workout state transitions, shared by UI and regression tests. */
const Training={
 restSeconds(ex,fallback){return Number.isInteger(ex?.restSeconds)&&ex.restSeconds>=0&&ex.restSeconds<=1800?ex.restSeconds:fallback},
 durationSeconds(reps){const match=String(reps||'').match(/(\d+(?:[.,]\d+)?)\s*(?:[-–—]\s*(\d+(?:[.,]\d+)?))?\s*(min(?:utos?)?|mins?|seg(?:undos?)?|s|minutes?|seconds?)\b/i);if(!match)return 0;const amount=Number((match[2]||match[1]).replace(',','.')),unit=match[3].toLowerCase();const seconds=Math.round(amount*(/^(?:min|mins|minute)/.test(unit)?60:1));return seconds>0&&seconds<=3600?seconds:0},
 exerciseTimeLeft(timer,now=Date.now()){return timer?Math.max(0,timer.end===null?timer.remaining:timer.end-now):0},
 syncExerciseTimer(t,ex,index,now=Date.now(),reset=false){if(!t)return false;const seconds=this.durationSeconds(ex?.reps);if(!seconds){if(t.exerciseTimer){t.exerciseTimer=null;return true}return false}const old=t.exerciseTimer;if(!reset&&old?.exercise===index){if(t.startedAt!==null&&!t.rest&&old.end===null&&old.remaining>0){old.end=now+old.remaining;return true}return false}t.exerciseTimer={exercise:index,duration:seconds,remaining:seconds*1000,end:t.startedAt===null||t.rest?null:now+seconds*1000,finished:false};return true},
 pauseExerciseTimer(t,now=Date.now()){if(!t?.exerciseTimer||t.exerciseTimer.end===null)return false;t.exerciseTimer.remaining=this.exerciseTimeLeft(t.exerciseTimer,now);t.exerciseTimer.end=null;return true},
 totalSets(ex){const n=Number(ex.sets);return Number.isInteger(n)&&n>0&&n<=100?n:1},
 /* Set adjustments belong to one session; the saved plan keeps its original number of sets. */
 sessionWorkout(workout,t){const totals=t?.setTotals;return totals&&Object.keys(totals).length?{...workout,items:workout.items.map((item,i)=>Number.isInteger(totals[i])&&totals[i]>0&&totals[i]<=100?{...item,sets:String(totals[i])}:item)}:workout},
 /* Going down to the sets already done completes the exercise; going up on a completed one reopens it. */
 canAdjustSets(t,items,done,i,change){if(!t||t.finished||!items[i])return false;const total=this.totalSets(items[i])+change;return total>=1&&total<=100&&(change>0||!done.includes(i))&&total>=this.count(t,i,items[i],done)},
 adjustSets(t,workout,done,i,change,now=Date.now()){
  const before=this.sessionWorkout(workout,t).items;if(!this.canAdjustSets(t,before,done,i,change))return done;
  const count=this.count(t,i,before[i],done),total=this.totalSets(before[i])+change;t.setTotals={...t.setTotals,[i]:total};t.sets={...t.sets,[i]:count};
  if(done.includes(i)){t.current=i;t.exerciseTimer=null;if(t.rest){t.rest.nextExercise=i;t.rest.betweenExercises=t.rest.exercise!==i}return done.filter(index=>index!==i)}
  if(count<total)return done;
  const items=this.sessionWorkout(workout,t).items,updated=[...done,i],cycleNext=this.nextCycle(items,t.sets,this.cycleMembers(items,i),i);
  t.finished=updated.length===items.length;t.current=cycleNext>=0?cycleNext:this.next(items,updated,i);t.exerciseTimer=null;
  if(t.finished)this.complete(t,now);else if(t.rest){t.rest.nextExercise=t.current;t.rest.betweenExercises=t.current!==t.rest.exercise}
  return updated;
 },
 complete(t,now){if(t.startedAt!==null)t.elapsed+=Math.max(0,now-t.startedAt);t.startedAt=null;t.rest=null;t.completedAt=now;t.outcome='complete';t.focus=false},
 /* What was lifted in each set. Blank fields are simply not recorded. */
 setEntry(kgText,repsText){const kgValue=String(kgText??'').trim().replace(',','.'),repsValue=String(repsText??'').trim(),kg=/^\d{1,4}(\.\d{1,2})?$/.test(kgValue)?Number(kgValue):null,reps=/^\d{1,3}$/.test(repsValue)?Number(repsValue):null;return kg===null&&reps===null?null:{kg,reps}},
 recordSets(t,i,from,to,entry){const sets=[...(t.log?.[i]||[])].slice(0,from);while(sets.length<from)sets.push(null);while(sets.length<to)sets.push(entry);t.log={...t.log,[i]:sets}},
 trimSets(t,i,count){if(t.log?.[i])t.log={...t.log,[i]:t.log[i].slice(0,count)}},
 /* Same day, or a workout still in use around midnight, keeps the screen as it is. */
 shouldRollOver(openDate,today,t,now=Date.now()){return openDate!==today&&!(t&&now-(Number(t.updatedAt)||0)<4*3600000)},
 resumeDay(sessions,week){const entry=Object.entries(sessions||{}).filter(([key,value])=>key.startsWith(week+':')&&value&&!value.finished&&(value.startedAt!==null||Number(value.elapsed)>0||Number.isInteger(value.current))).sort((a,b)=>(Number(b[1].updatedAt)||Number(b[1].startedAt)||Number(b[1].elapsed)||0)-(Number(a[1].updatedAt)||Number(a[1].startedAt)||Number(a[1].elapsed)||0))[0];if(!entry)return null;const day=Number(entry[0].slice(week.length+1));return Number.isInteger(day)&&day>=0&&day<=6?day:null},
 count(t,i,ex,done){if(done.includes(i))return this.totalSets(ex);return Math.min(this.totalSets(ex),Math.max(0,Number(t?.sets?.[i])||0))},
 next(items,done,after=-1){for(let step=1;step<=items.length;step++){const i=(after+step)%items.length;if(!done.includes(i))return i}return -1},
 movedIndex(i,from,to){if(!Number.isInteger(i))return i;if(i===from)return to;if(from<i&&i<=to)return i-1;if(to<=i&&i<from)return i+1;return i},
 moveItem(items,from,to){const copy=[...items];copy.splice(to,0,copy.splice(from,1)[0]);return copy},
 /* Progress is stored by position, so every stored index must follow its exercise. */
 moveSession(t,from,to){if(!t||typeof t!=='object')return t;const at=i=>this.movedIndex(i,from,to);if(t.sets)t.sets=Object.fromEntries(Object.entries(t.sets).map(([i,count])=>[at(Number(i)),count]));if(t.setTotals)t.setTotals=Object.fromEntries(Object.entries(t.setTotals).map(([i,total])=>[at(Number(i)),total]));if(t.log)t.log=Object.fromEntries(Object.entries(t.log).map(([i,sets])=>[at(Number(i)),sets]));t.current=at(t.current);if(t.rest){t.rest.exercise=at(t.rest.exercise);t.rest.nextExercise=at(t.rest.nextExercise)}if(t.exerciseTimer)t.exerciseTimer.exercise=at(t.exerciseTimer.exercise);return t},
 cycleMembers(items,i){const cycle=items[i]?.cycle;if(!cycle)return [];return items.map((item,index)=>item?.cycle===cycle?index:-1).filter(index=>index>=0)},
 nextCycle(items,counts,members,after){if(members.length<2)return -1;const minimum=Math.min(...members.map(i=>Math.max(0,Number(counts?.[i])||0)));for(let step=1;step<=members.length;step++){const i=members[(members.indexOf(after)+step+members.length)%members.length];if((Number(counts?.[i])||0)<this.totalSets(items[i])&&(Number(counts?.[i])||0)===minimum)return i}return -1},
 predictNext(t,items,done,i,all=false){if(!t||!items[i])return this.next(items,done,i);const copy={...t,startedAt:0,finished:false,rest:null,sets:{...(t.sets||{})}};this.mark(copy,items,done,i,all,0,0);return copy.finished?-1:copy.current},
 /* Progress line for the rest notification: what comes next and how much of the workout is done. */
 restSummary(t,items,done){const i=t?.rest?.nextExercise??t?.rest?.exercise,item=items[i];if(!item)return '';const total=this.totalSets(item),sets=total>1?` · série ${Math.min(total,this.count(t,i,item,done)+1)} de ${total}`:'';return `A seguir: ${item.name}${sets}\n${done.length} de ${items.length} exercícios concluídos`},
 restLeft(t,now=Date.now()){return t?.rest?Math.max(0,t.rest.end===null?t.rest.remaining:t.rest.end-now):0},
 mark(t,items,done,i,all,restSeconds,now=Date.now()){
  if(!t||t.startedAt===null||done.includes(i)||!items[i])return done;
  t.sets??={};const total=this.totalSets(items[i]);t.sets[i]=all?total:Math.min(total,this.count(t,i,items[i],done)+1);
  const updated=t.sets[i]===total?[...done,i]:[...done];t.finished=updated.length===items.length;
  const members=this.cycleMembers(items,i),cycleNext=this.nextCycle(items,t.sets,members,i);
  t.current=cycleNext>=0?cycleNext:t.sets[i]===total?this.next(items,updated,i):i;
  t.exerciseTimer=null;
  t.rest=!t.finished&&restSeconds>0?{end:now+restSeconds*1000,remaining:restSeconds*1000,exercise:i,nextExercise:t.current,betweenExercises:t.current!==i,seconds:restSeconds}:null;
  if(t.finished)this.complete(t,now);
  return updated;
 }
};
if(typeof module!=='undefined')module.exports=Training;
