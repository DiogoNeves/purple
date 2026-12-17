import { useState } from 'react';
import { ArrowDownToLine, Check, ChevronDown } from 'lucide-react';
import { rulesFor, releaseDocument } from './release';
import { nodeGame } from './score-host';

function Choice({ id, question, value, pick, options }) {
  return <fieldset id={id} className="release-choice">
    <legend>{question}</legend>
    {options.map(([key,label]) => <button type="button" key={label} aria-pressed={key===value}
      onClick={() => pick(key)}>{key===value && <Check/>}{label}</button>)}
  </fieldset>;
}

export function Publish({game, save, html, download, integrate}) {
  const r = rulesFor(game);
  const [field,setField] = useState('');
  function change(patch) {
    save({...game,id:game.id ?? crypto.randomUUID(),release:{...game.release,...patch}});
  }
  const pick = key => value => change({[key]:value});
  const code = game.modules.map(m=>m.code).join('\n');
  const finish = /purpleRun\.finish\s*\(/.test(code);
  const saves = /purpleRun\.save\s*\(/.test(code) && code.includes('purpleRun.resume');
  const fields = [...new Set(['wave','score','shields',...(game.release?.custom ?? [])])];
  const unused = r.fields.filter(k=>!new RegExp('\\b'+k+'\\b').test(code));
  const missing = !finish || (r.fields.length>0 && !saves) || !!unused.length;
  return <section className="publish">
    <p>Choose what happens between runs. Playtest with temporary data before you export.</p>
    <form className="own-choice" onSubmit={e => {
      e.preventDefault();
      const title=e.currentTarget.elements.title.value.trim();
      if (title) save({...game,title,id:game.id ?? crypto.randomUUID()});
    }}><input key={game.title} name="title" aria-label="Game title" maxLength={64} defaultValue={game.title} required/><button className="quiet">Rename</button></form>
    <Choice id="players" question="Who’s playing?" value={r.profiles?'profile':r.named?'guest':'solo'}
      pick={mode=>change({named:mode!=='solo',profiles:mode==='profile'})}
      options={[['solo','Solo'],['guest','Named guests'],['profile','Returning players']]}/>
    {r.profiles && <p>Players create a private code and use it to return on any device. The preview simulates profiles by name. Sign-in runs in the Node export.</p>}
    <div className="nested">
      <Choice id="scoring" question="Track scores?" value={r.scores} pick={pick('scores')} options={[[true,r.profiles?'Keep records':r.named?'Leaderboard':'Personal best'],[false,'No scores']]}/>
      {r.scores && <div className="nested">
        {r.named && <Choice question={r.profiles?'Who sees each record?':'Who can see the leaderboard?'} value={r.online} pick={pick('online')} options={[[false,r.profiles?'Only the player':'This device'],[true,'Everyone online']]}/>}
        <Choice question="Which result counts?" value={r.winsOnly} pick={pick('winsOnly')} options={[[false,'Every run'],[true,'Wins only']]}/>
        <Choice question="What beats a record?" value={r.lower} pick={pick('lower')} options={[[false,'Higher score'],[true,'Lower score']]}/>
        {r.named && (!r.profiles || r.online) && <Choice question="How many places?" value={r.limit} pick={pick('limit')} options={[[5,'Top 5'],[10,'Top 10']]}/>}
      </div>}
    </div>
    {!r.profiles && <Choice id="saving" question="Keep local data after a reload?" value={r.persistent} pick={pick('persist')} options={[[true,'Save locally'],[false,'Nothing']]}/>}
    {r.persistent && <div className="nested">
      <Choice id={r.profiles?"saving":undefined} question="Can players continue a run?" value={game.release?.checkpoint!==false} pick={pick('checkpoint')} options={[[true,'Last checkpoint'],[false,'Start fresh']]}/>
      {game.release?.checkpoint!==false && <div className="nested">
        <strong>What goes in a checkpoint?</strong>
        <p>Unchecked values reset on Continue. A finished run clears its checkpoint.</p>
        {fields.map(k=><label key={k}><input type="checkbox" checked={r.fields.includes(k)} onChange={e=>change({fields:e.target.checked?[...r.fields,k]:r.fields.filter(f=>f!==k)})}/> {k}</label>)}
        {fields.length<12 && <form className="own-choice" onSubmit={e=>{
          e.preventDefault();
          if(!fields.includes(field)) change({custom:[...(game.release?.custom??[]),field],fields:[...r.fields,field]});
          setField('');
        }}><input aria-label="Checkpoint field" placeholder="e.g. coins" required pattern="[a-zA-Z][a-zA-Z0-9_]{0,23}" maxLength={24} value={field} onChange={e=>setField(e.target.value)}/><button className="quiet">Add field</button></form>}
        <small>The game must save and read each field as a non-negative integer.</small>
      </div>}
    </div>}
    <details id="shipping" open className="shipping"><summary><ChevronDown/> {r.hosted?'Hosted game · Node.js':'Standalone web game · HTML'}</summary>
      {r.hosted ? <p>{r.online?'Names and best scores are public.':'Profiles are private.'} Scores are self-reported. Use for casual play only. Run <code>node game.mjs</code> with Node 24, or deploy to a Node host with a writable disk and HOST=0.0.0.0. Serve over HTTPS. {r.profiles?'Profiles and checkpoints use a local server file.':'Checkpoints stay on the device.'}</p> : <p>Upload index.html to a static host or open it locally. Use a stable web address for browser saves.</p>}
      {missing && <div role="alert"><p>This build needs { !finish?'a finish event':unused.length?'support for '+unused.join(', '):'checkpoint support' }. You can still download a raw draft.</p>
        <button className="quiet" onClick={integrate}>Prepare a request in Game chat</button></div>}
      <button className="primary" disabled={!html || missing} onClick={()=>{
        const page=releaseDocument(html,r);
        if(r.hosted) download('game.mjs',nodeGame(page,r),'text/javascript');
        else download('index.html',page,'text/html');
      }}><ArrowDownToLine/> Download {r.hosted?'game.mjs':'index.html'}</button>
    </details>
  </section>;
}

export function ReleaseSummary({game}) {
  const r=rulesFor(game);
  const score = r.scores ? [r.online?'Shared':r.named && !r.profiles?'Local':'Private',r.lower?'lowest':'highest',r.winsOnly?'win':'score'].join(' · ') : 'Off';
  return <div className="release-summary">
    {[
      ['players','Players',r.profiles?'Private player codes':r.named?'Guest names':'Solo'],
      ['scoring','Scores',score],
      ['saving','Continue',r.fields.length?r.fields.join(', '):'Start fresh'],
      ['shipping','Export',r.hosted?'Node.js server':'Single HTML file'],
    ].map(([id,label,value])=><button key={id} onClick={()=>{
      const section=document.getElementById(id);
      section.scrollIntoView({block:'center'});
      section.querySelector('button,summary')?.focus({preventScroll:true});
    }}><span>{label}</span><strong>{value}</strong></button>)}
  </div>;
}
