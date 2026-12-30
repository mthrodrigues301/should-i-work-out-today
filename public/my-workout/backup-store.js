/* Local backup file. Push tokens and consent never leave the device in it. */
const WorkoutBackup=(()=>{
 const REPLACED=['mt-plan','mt-progress','mt-sessions','mt-rest-seconds','mt-sound','mt-awake'],MERGED=['mt-history-v1','mt-profile-v1','workout-completions-v1'],CHECKINS='workout-check-ins-v1';
 const isObject=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value);
 const get=(storage,key)=>{try{return JSON.parse(storage.getItem(key)??'null')}catch{return null}};
 const isBackup=value=>isObject(value)&&value.app==='my-workout'&&value.type==='backup'&&isObject(value.data);
 function create(storage,now=Date.now()){const data={};for(const key of [...REPLACED,...MERGED,CHECKINS]){const value=get(storage,key);if(value!==null)data[key]=value}return {app:'my-workout',type:'backup',version:1,exportedAt:now,data}}
 function parse(text,validPlan){let value;try{value=JSON.parse(text)}catch{throw Error('Este arquivo não é um backup do My Workout.')}if(!isBackup(value)||value.version!==1||!Number.isFinite(value.exportedAt))throw Error('Este arquivo não é um backup do My Workout.');const data=value.data;if((data['mt-plan']!==undefined&&!validPlan(data['mt-plan']))||['mt-progress','mt-sessions',...MERGED].some(key=>data[key]!==undefined&&!isObject(data[key]))||(data[CHECKINS]!==undefined&&!Array.isArray(data[CHECKINS])))throw Error('O backup está danificado e não foi restaurado. Nada mudou neste aparelho.');return value}
 /* A workout that was running when the file was made comes back paused. */
 function pausedSessions(sessions,at){return Object.fromEntries(Object.entries(sessions).filter(([,t])=>isObject(t)).map(([key,t])=>[key,Number.isFinite(t.startedAt)?{...t,elapsed:(Number(t.elapsed)||0)+Math.max(0,at-t.startedAt),startedAt:null,rest:null,exerciseTimer:null}:t]))}
 function restore(storage,backup){const next={},data=backup.data;for(const key of REPLACED)if(data[key]!==undefined)next[key]=key==='mt-sessions'?pausedSessions(data[key],backup.exportedAt):data[key];for(const key of MERGED)if(data[key]){const current=get(storage,key);next[key]={...(isObject(current)?current:{}),...data[key]}}if(data[CHECKINS]){const current=get(storage,CHECKINS);next[CHECKINS]=[...new Set([...(Array.isArray(current)?current:[]),...data[CHECKINS]])]}
  const before=Object.keys(next).map(key=>[key,storage.getItem(key)]);try{for(const [key,value] of Object.entries(next))storage.setItem(key,JSON.stringify(value))}catch(error){for(const [key,value] of before)try{value===null?storage.removeItem(key):storage.setItem(key,value)}catch{}throw Error('Não há espaço para restaurar neste navegador. Nada mudou.')}}
 return {create,parse,restore,isBackup};
})();
if(typeof module!=='undefined')module.exports=WorkoutBackup;
