/* Tolerant workout text importer: accepts common variations and reports every line it could not use. */
(function(root){
 const DAYS=['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
 const DAY='(domingo|segunda|terca|quarta|quinta|sexta|sabado|dom|seg|ter|qua|qui|sex|sab)',FULL_DAY='(domingo|segunda|terca|quarta|quinta|sexta|sabado)';
 const SUFFIX='(?:[\\s-]*feira)?\\b';
 const LEADING_DAY=new RegExp(`^${DAY}\\b${SUFFIX}\\.?\\s*(?:[—–:|-]+\\s*|(?=\\()|$)`),LEADING_FULL_DAY=new RegExp(`^${FULL_DAY}${SUFFIX}\\s*`);
 const TRAILING_DAY=new RegExp(`(?:^|[\\s(—–:-])${FULL_DAY}${SUFFIX}\\)?\\s*:?$`);
 const MORE_DAYS=new RegExp(`^\\s*(?:,|/|\\+|e\\b|a\\b|ate\\b)\\s*${DAY}\\b`);
 const TIME='(?:min(?:utos?)?|mins|seg(?:undos?)?|s)\\b';
 const NUMBER='\\d{1,3}';
 /* One output character per input character, so positions match the original text. */
 const fold=text=>[...text].map(c=>c.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().slice(0,c.length)||c).join('');
 const dayIndex=name=>DAYS.findIndex(day=>fold(day).startsWith(fold(name).slice(0,3)));

 /* 90, 90s, 1:30, 1 min, 1min30, 2' and "descanso 90" all become seconds. */
 function restSeconds(text){
  const value=fold(String(text??'').trim()).replace(/^(?:descanso|desc\.?|intervalo|pausa)\s*(?:de\s*)?[:=]?\s*/,'').replace(/\s*(?:de\s+)?(?:descanso|intervalo|pausa)$/,'').trim();
  let match,seconds=null;
  if(match=value.match(/^(\d+)\s*(?:s|seg\.?|segundos?|"|'')?$/))seconds=Number(match[1]);
  else if(match=value.match(/^(\d+):([0-5]\d)$/))seconds=Number(match[1])*60+Number(match[2]);
  else if(match=value.match(/^(\d+)\s*(?:min(?:utos?)?|m|')\s*(?:e\s*)?(?:([0-5]?\d)\s*(?:s|seg(?:undos?)?|")?)?$/))seconds=Number(match[1])*60+Number(match[2]||0);
  return seconds!==null&&seconds<=1800?seconds:null;
 }
 const blank=text=>/^[\s—–-]*$/.test(text||'');
 const cleanReps=text=>text.replace(/\s*(?:repeti(?:ções|coes|ção|cao)|reps?)\.?\s*$/i,'').trim();

 function build(name,sets,reps,extra){
  const item={name:name.replace(/[\s:–—-]+$/,'').trim(),sets,reps:cleanReps(reps)},notes=[];
  if(!item.name||!item.reps||item.name.length>200||item.reps.length>200)return null;
  if(!blank(extra.rest)){const rest=restSeconds(extra.rest);if(rest===null)notes.push(`descanso “${extra.rest}” ignorado`);else item.restSeconds=rest}
  for(const [field,label] of [['machine','máquina'],['cycle','grupo do ciclo']])if(!blank(extra[field])){if(extra[field].length<=40)item[field]=extra[field];else notes.push(`${label} ignorada`)}
  if(!blank(extra.image)){if(extra.image.length<=1000&&/^(?:https:\/\/|\/(?!\/))/i.test(extra.image))item.image=extra.image;else notes.push('imagem ignorada')}
  return {item,notes};
 }
 function fromColumns(cols){
  const [name,second='',third='']=cols;
  const sets=second.match(/^([1-9]\d?|100|—|-)\s*(?:x|×|s[ée]ries?|sets?)?$/i);
  if(cols.length>=3&&sets)return build(name,sets[1],third,{rest:cols[3],machine:cols[4],cycle:cols[5],image:cols[6]});
  const joined=second.match(/^([1-9]\d?|100)\s*(?:s[ée]ries?\s*(?:de\s*)?|[×x]\s*)(.+)$/i);
  if(joined)return build(name,joined[1],joined[2],{rest:cols[2],machine:cols[3],cycle:cols[4],image:cols[5]});
  if(/^\d.*(?:min|seg|\ds| s)(?:utos?|undos?)?$/i.test(second))return build(name,'1',second,{rest:cols[2],machine:cols[3],cycle:cols[4],image:cols[5]});
  return null;
 }
 /* "Supino 3x10", "Supino - 3 séries de 8 a 12", "3x10 Supino" and "Esteira 20 min". */
 const REPS=`(?:${NUMBER}(?:\\s*(?:[-–—/]|a|até)\\s*${NUMBER})*(?:\\s*${TIME})?|(?:até\\s+a\\s+)?falha|m[áa]x(?:imo)?)`;
 const COUNT='([1-9]\\d?|100)\\s*(?:[x×]|s[ée]ries?\\s*(?:de|x|×)?)\\s*';
 const NAME_FIRST=new RegExp(`^(.*?[^\\s\\d:–—-].*?)[\\s:–—-]+${COUNT}(${REPS})(?![\\dx×])(.*)$`,'i');
 const SETS_FIRST=new RegExp(`^${COUNT}(${REPS})\\s*(?:repeti(?:ções|coes)|reps?)?\\s*[:–—-]?\\s+(?:de\\s+)?(\\D.*)$`,'i');
 const DURATION=new RegExp(`^(\\D.*?)[\\s:–—-]+(${NUMBER}(?:\\s*(?:[-–—]|a)\\s*${NUMBER})?\\s*${TIME})$`,'i');
 function fromSentence(line){
  let match=line.match(NAME_FIRST);
  if(match){
   /* "3x10 - 60s" could be a range or a rest, so it is never guessed. */
   if(/\d\s+[-–—]\s+\d+\s*\D/.test(match[3]))return null;
   const rest=match[4].replace(/^\s*(?:repeti(?:ções|coes)|reps?)\b\.?/i,'').replace(/^[\s,;/(–—-]+|[\s).;]+$/g,'');
   if(!rest)return build(match[1],match[2],match[3],{});
   const seconds=/^\d+$/.test(rest)?null:restSeconds(rest),built=build(match[1],match[2],match[3],seconds===null?{}:{rest});
   if(built&&seconds===null)built.notes.push(`“${rest}” ignorado`);
   return built;
  }
  if(match=line.match(SETS_FIRST))return build(match[3],match[1],match[2],{});
  if(match=line.match(DURATION))return build(match[1],'1',match[2],{});
  return null;
 }
 function parseExercise(line){
  const separator=line.includes('|')?'|':line.includes('\t')?'\t':null;
  if(!separator)return fromSentence(line);
  const cols=line.split(separator).map(col=>col.trim());if(cols[0]==='')cols.shift();if(cols.at(-1)==='')cols.pop();
  return cols.length>=2&&cols[0]?fromColumns(cols):cols.length===1?fromSentence(cols[0]):null;
 }
 function parseHeading(line,marked){
  const folded=fold(line);let match=folded.match(LEADING_DAY)||(marked||!/\d/.test(line)?folded.match(LEADING_FULL_DAY):null);
  if(match){
   const days=[dayIndex(match[1])];let rest=line.slice(match[0].length),more;
   /* "Segunda e quinta" fills both days; a range such as "segunda a sexta" is not guessed. */
   while(more=fold(rest).match(MORE_DAYS)){if(/^\s*(?:a|ate)\b/.test(more[0]))return {days:[],title:''};days.push(dayIndex(more[1]));rest=rest.slice(more[0].length).replace(/^[\s-]*feira\b/i,'')}
   return {days,title:rest.replace(/^[\s—–:|-]+/,'').replace(/^\((.*)\)$/,'$1').trim()};
  }
  match=folded.match(TRAILING_DAY);
  return match?{days:[dayIndex(match[1])],title:line.slice(0,match.index).replace(/[\s(—–:-]+$/,'').trim()}:null;
 }
 const isDecoration=line=>/^[\s|:*_=—–-]*$/.test(line)||/^```/.test(line);
 const isTableHeader=line=>/^\|?\s*(?:exercicios?|nome[^|]*)\s*\|\s*(?:n[^|]*)?(?:series?|sets)\b/.test(fold(line));

 function parse(text){
  const plan={},ignored=[],notes=[];let current=null,level=0,lost=false;
  String(text??'').split(/\r?\n/).forEach((raw,index)=>{
   const trimmed=raw.trim();if(!trimmed||isDecoration(trimmed)||isTableHeader(trimmed))return;
   const hashes=trimmed.match(/^#{1,6}/)?.[0].length||0,bold=/^(\*\*|__).+\1:?$/.test(trimmed);
   const line=trimmed.replace(/^#{1,6}\s*/,'').replace(/\*\*|__|`/g,'').replace(/^(?:[-*•·]\s+|\d{1,2}\s*[.)]\s+|\d{1,2}\s+[-–—]\s+)/,'').trim();
   const report=()=>ignored.push({line:index+1,text:trimmed});
   const exercise=hashes?null:parseExercise(line),heading=exercise?null:parseHeading(line,Boolean(hashes)||bold);
   if(heading){
    current=heading.days.length?heading.days:null;lost=!current;level=hashes||level;
    if(!current)report();
    for(const day of current||[]){if(plan[day])continue;plan[day]={title:(heading.title||DAYS[day]).slice(0,159),items:[]}}
    return;
   }
   /* A same-level heading without a day starts another workout; its exercises must not join the previous day. */
   if(hashes){if(hashes<=level||!current){current=null;lost=true;report()}return}
   if(!exercise){if(current||lost)report();return}
   if(!current){report();return}
   for(const day of current)plan[day].items.push({...exercise.item});
   if(exercise.notes.length)notes.push({line:index+1,text:exercise.item.name,note:exercise.notes.join(', ')});
  });
  for(const day of Object.keys(plan))if(!plan[day].items.length&&day!=='0')delete plan[day];
  return {plan,ignored,notes,days:Object.values(plan).filter(workout=>workout.items.length).length,exercises:Object.values(plan).reduce((sum,workout)=>sum+workout.items.length,0)};
 }
 root.WorkoutImport=Object.freeze({parse,restSeconds});
 if(typeof module!=='undefined')module.exports=root.WorkoutImport;
})(typeof window!=='undefined'?window:globalThis);
