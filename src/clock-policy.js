export const explicitlyPaused=(s,ui={},hidden=false)=>hidden||ui.dialog?.kind==='pause'||s?.modal?.kind==='pause';
export const shouldRunClock=(s,ui={},hidden=false)=>!!s&&!ui.title&&['TUTORIAL','BUSINESS'].includes(s.stage)&&!s.paused&&!explicitlyPaused(s,ui,hidden);
