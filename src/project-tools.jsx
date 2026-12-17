import { useState } from 'react';
import { activeDecisions, aspectOf, aspects } from './studio-model';

export function ProjectTools({ project, aspect, select, develop, busy, save, download, jump }) {
  const [form, setForm] = useState('');
  const names = aspects(project);
  const adding = form === 'aspect';
  const docs = (project.artefacts ?? []).filter(doc => doc.aspect === aspect);
  return <>
    <div className="branch-tools">
      <fieldset className="aspect-switch">
        <legend className="visually-hidden">Project aspect</legend>
        {names.map(name => <label key={name}>
          <input type="radio" className="visually-hidden" checked={aspect === name} name="aspect"
            disabled={busy} onChange={() => { setForm(''); select(name); }} />
          <span>{name}{activeDecisions(project).some(node => aspectOf(node) === name && node.review) || project.artefacts?.some(doc => doc.aspect === name && doc.review) ? ' · Review' : ''}</span>
        </label>)}
      </fieldset>
      <button className="quiet" disabled={busy} aria-expanded={adding} onClick={() => setForm(adding ? '' : 'aspect')}>+ Aspect</button>
      <button className="quiet" disabled={busy} aria-expanded={form === 'artefact'} onClick={() => setForm(form === 'artefact' ? '' : 'artefact')}>+ Artefact</button>
    </div>
    {form && <form key={form} className="own-choice" onSubmit={event => {
      event.preventDefault();
      const input = event.currentTarget.elements.subject;
      const value = input.value.trim();
      if (!value) return;
      if (adding && names.some(name => name.toLowerCase() === value.toLowerCase())) {
        input.setCustomValidity('This aspect already exists.'); input.reportValidity(); return;
      }
      develop({ type: form, aspect: adding ? value : aspect, message: adding ? 'Explore ' + value : value });
      setForm('');
    }}>
      <input autoFocus name="subject" autoComplete="off" autoCorrect="off" required maxLength={adding ? 48 : 800}
        aria-label={adding ? 'Aspect name' : 'Artefact brief'} onChange={event => event.target.setCustomValidity('')}
        placeholder={adding ? 'Marketing, accessibility…' : 'Describe a draft, e.g. store page copy…'} />
      <button className="quiet">{adding ? 'Add aspect' : 'Draft'}</button>
    </form>}
    {aspect === 'Game' && !project.starter && !project.nodes.some(node => node.foundation) &&
      <button className="quiet" disabled={busy} onClick={() => develop({ type: 'foundations', message: 'Define vision, scope and implementation' })}>
        Define vision, scope and implementation
      </button>}
    {docs.slice().reverse().map(doc => <details className="artefact" open={doc === project.artefacts.at(-1) && project.history.at(-1)?.reply === doc.reply} key={project.artefacts.indexOf(doc)}>
      <summary>{doc.title}{doc.review && ' · Review'}</summary>
      {doc.review && <p>Linked decisions changed. Check this draft before using it.</p>}
      <Connections item={doc} project={project} jump={jump} busy={busy} />
      <form onSubmit={event => {
        event.preventDefault();
        const body = event.currentTarget.elements.content.value.trim();
        if (body) save({ ...project, artefacts: project.artefacts.map(item => item === doc ? { ...doc, body, review: false } : item) });
      }}>
        <textarea key={doc.body} name="content" aria-label={doc.title} defaultValue={doc.body} rows={10} required />
        <div className="branch-tools">
          <button className="quiet" disabled={busy}>Save draft</button>
          <button type="button" className="quiet" onClick={event => download('draft.md', event.currentTarget.form.elements.content.value, 'text/markdown')}>Download Markdown</button>
        </div>
      </form>
    </details>)}
  </>;
}

export function Connections({ expanded, item, project, jump, busy, save }) {
  const active = activeDecisions(project);
  const incoming = item.links ?? [];
  const outgoing = item.id ? active.filter(node => node.links?.some(link => link.id === item.id)) : [];
  const choices = active.filter(node => node.id !== item.id && !incoming.some(link => link.id === node.id));
  function update(links) {
    save({ ...project, nodes: project.nodes.map(node => node === item ? { ...node, links } : node) });
  }
  if (!save && !incoming.length) return null;
  return <details open={expanded} className="connections">
    <summary>Connections · {incoming.length + outgoing.length}</summary>
    {[...incoming.map(link => ({ node: project.nodes.find(n => n.id === link.id), link })),
      ...outgoing.map(node => ({ node }))].map(({ node, link }) => node && <div key={(link ? 'in' : 'out') + node.id}>
      <small>{link ? 'Depends on' : 'Influences'} · {aspectOf(node)}</small>
      <button className="quiet" disabled={busy || !active.includes(node)} onClick={() => jump(node)}>{node.question} {node.answer}</button>
      {link && <small>{link.why}</small>}
      {save && link && <button className="quiet" disabled={busy} onClick={() => update(incoming.filter(edge => edge !== link))}>Unlink</button>}
    </div>)}
    {save && <select className="renderer" value="" disabled={busy} aria-label="Add dependency" onChange={event =>
      update([...incoming, { id: event.target.value, why: 'Linked by you' }])}>
      <option disabled value="">+ Depends on…</option>
      {choices.map(node => <option value={node.id} key={node.id}>{aspectOf(node)} · {node.question}</option>)}
    </select>}
  </details>;
}
