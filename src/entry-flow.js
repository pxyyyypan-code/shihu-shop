/** Opening-screen decisions are read-only; a saved run is replaced only by an explicit start. */
export function entryDecision(save){
 if(save.status==='empty')return 'new';
 if(save.status==='valid')return save.state.stage==='RESULT'?'new':'resume';
 return 'recover';
}
