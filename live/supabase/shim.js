// the game's files were written for a page; on the server these few things stand in for it
globalThis.window??=globalThis;
globalThis.matchMedia??=()=>({matches:false,addEventListener(){}});
globalThis.document??={documentElement:{},addEventListener(){}};
