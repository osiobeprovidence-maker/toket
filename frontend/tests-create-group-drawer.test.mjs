import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileURLToPath } from 'node:url';

test('create group renders a drawer with selected connections and image controls',async()=>{
  const vite=await createServer({root:fileURLToPath(new URL('.',import.meta.url)),configFile:false,
    optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {CreateGroupDrawer}=await vite.ssrLoadModule('/src/components/CreateGroupDrawer.tsx');
    const props={name:'Weekend plans',search:'',members:['a','b'],file:{},preview:'blob:preview',
      friends:[{owner:'a',name:'Ada'},{owner:'b',name:'Ben'}],busy:false,notice:'',
      onName(){},onSearch(){},onMembers(){},onFile(){},onNotice(){},onClose(){},onCreate(){}};
    const html=renderToStaticMarkup(createElement(CreateGroupDrawer,props));
    assert.match(html,/role="dialog"/);
    assert.match(html,/chat-drawer-enter/);
    assert.match(html,/Weekend plans/);
    assert.match(html,/Group image preview/);
    assert.match(html,/Remove image/);
    assert.match(html,/2 selected/);
    assert.equal((html.match(/checked=""/g)||[]).length,2);
    const filtered=renderToStaticMarkup(createElement(CreateGroupDrawer,{...props,search:'Ada',busy:true}));
    assert.match(filtered,/Ada/);assert.doesNotMatch(filtered,/>Ben</);
    assert.match(filtered,/Creating…/);assert.match(filtered,/disabled=""/);
  }finally{await vite.close();}
});
