import test from 'node:test';
import assert from 'node:assert/strict';
import { challengeNeighbors, surpriseChallenge } from './src/components/events/challengeNavigation.ts';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { fileURLToPath } from 'node:url';

const board=[
  {id:'a',number:1,locked:false,revealed:true},
  {id:'b',number:2,locked:true,revealed:false},
  {id:'c',number:3,locked:false,revealed:false},
  {id:'d',number:4,locked:false,revealed:true},
];
test('navigation skips unavailable challenges and stops at the ends',()=>{
  assert.equal(challengeNeighbors(board,'a').previous,undefined);
  assert.equal(challengeNeighbors(board,'a').next.id,'c');
  assert.equal(challengeNeighbors(board,'c').previous.id,'a');
  assert.equal(challengeNeighbors(board,'d').next,undefined);
  assert.equal(challengeNeighbors(board,'b').next.id,'c');
});
test('surprise excludes completed and locked cards and avoids the current card',()=>{
  assert.equal(surpriseChallenge(board,new Set(['a']),'c',()=>0).id,'d');
  assert.equal(surpriseChallenge(board,new Set(['a','d']),'c',()=>0).id,'c');
  assert.equal(surpriseChallenge(board,new Set(['a','c','d']),null),undefined);
});
test('challenge dialog renders responsive controls with unavailable neighbors disabled',async()=>{
  const vite=await createServer({root:fileURLToPath(new URL('.',import.meta.url)),configFile:false,
    optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,hmr:false},appType:'custom'});
  try{
    const {ChallengeDialog}=await vite.ssrLoadModule('/src/components/events/ChallengeDialog.tsx');
    const html=renderToStaticMarkup(createElement(ChallengeDialog,{
      number:1,title:'Solo challenge',status:'Available',busy:false,onClose(){},onNext(){},children:'Challenge description'
    }));
    assert.match(html,/role="dialog"/);
    assert.match(html,/max-h-\[90dvh\]/);
    assert.match(html,/Challenge #1/);
    assert.match(html,/Challenge description/);
    assert.match(html,/<button[^>]*disabled=""[^>]*>Previous<\/button>/);
    assert.match(html,/>Next challenge<\/button>/);
  }finally{await vite.close();}
});
