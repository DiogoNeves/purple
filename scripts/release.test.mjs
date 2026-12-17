import test from 'node:test';
import assert from 'node:assert/strict';
import { checkpoint, recordScore, rulesFor, releaseDocument } from '../src/release.js';
import { starfall, editStarter } from '../src/starfall.js';
import { playerDocument } from '../src/studio-player.js';

test('leaderboard keeps one best per guest, ties stay stable and invalid events are ignored',()=>{
  const rank = (rows,name,score)=>recordScore(rows,name,score,{limit:2});
  const rows=rank(rank([],'Ash',10),'Lee',10);
  assert.deepEqual(rank(rows,'ash',2),rows);
  assert.deepEqual(rank(rows,'Ash',20).map(r=>r.score),[20,10]);
  assert.deepEqual(rank(rows,'Kai',15).map(r=>r.name),['Kai','Ash']);
  assert.deepEqual(recordScore(rows,'Lee',2,{lower:true,limit:2})[0],{name:'Lee',score:2});
  for(const invalid of [NaN,-1,Infinity,1.2,'10',1e9]) assert.equal(rank(rows,'J',invalid),rows);
  assert.equal(rank(rows,'<script>',10),rows);
});

test('hidden release choices cannot enable the network or save extra data',()=>{
  const game = {release:{named:false,online:true,persist:false,fields:['coins']}};
  assert.equal(rulesFor(game).online,false);
  assert.deepEqual(rulesFor(game).fields,[]);
  game.release.persist=true;
  assert.deepEqual(checkpoint({coins:9,score:5,name:'A'},rulesFor(game).fields),{coins:9});
  assert.deepEqual(checkpoint({coins:-1},['coins']),{});
});

test('download embeds only game and selected rules, with script-safe strings',()=>{
  const game=starfall();
  game.history.push({request:'private history'});
  game.title='</script><script>alert(1)</script>';
  const html=releaseDocument(playerDocument(game.modules),rulesFor(game));
  assert.equal(html.match(/<script>/g).length,1);
  assert.doesNotMatch(html,/private history|api\.openai\.com/);
  assert.match(html,/connect-src 'none'/);
});

test('starter restores dependent rules after switching back',()=>{
  const game=starfall();
  const hard=editStarter(game,game.nodes[1],'One shield');
  const short=editStarter(hard,game.nodes[0],'One wave');
  const back=editStarter(short,game.nodes[0],'Three waves');
  assert.notEqual(short.modules[0].code,hard.modules[0].code);
  assert.equal(back.modules[0].code,hard.modules[0].code);
});
