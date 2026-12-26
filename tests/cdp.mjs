
export class CDP {
  constructor(ws) {this.ws=ws;this.id=0;this.pending=new Map();this.events=new Map();ws.addEventListener('message',e=>{let v=JSON.parse(e.data);if(v.id){let p=this.pending.get(v.id);this.pending.delete(v.id);if(v.error)p?.reject(Error(v.error.message));else p?.resolve(v.result)}else for(let cb of this.events.get(v.method)||[])cb(v.params,v.sessionId)});}
  static async connect(port) {let r=await (await fetch('http://127.0.0.1:'+port+'/json/version')).json();let w=new WebSocket(r.webSocketDebuggerUrl);await new Promise((r,j)=>{w.onopen=r;w.onerror=j});return new CDP(w)}
  send(method,params={},sessionId) {let id=++this.id;return new Promise((resolve,reject)=>{this.pending.set(id,{resolve,reject});this.ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}))})}
  on(method,cb){if(!this.events.has(method))this.events.set(method,[]);this.events.get(method).push(cb)}
  async page(){let {targetId}=await this.send('Target.createTarget',{url:'about:blank'});let {sessionId}=await this.send('Target.attachToTarget',{targetId,flatten:true});await this.send('Page.enable',{},sessionId);return {targetId,sessionId,send:(m,p)=>this.send(m,p,sessionId),eval:async(expression)=>{let r=await this.send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}}}
  close(){this.ws.close()}
}
