/*
 * Organisation checklist templates (sections from spreadsheets), sectioned project checklists,
 * admin-only editing of tasks / events / meetings / notes, and the Neura Work rename.
 */
const { test, before, after, describe } = require('node:test');
const assert = require('node:assert/strict');
const { start, stop, call, login } = require('./helpers');

const PASS = 'Password123!';
const ctx = {};

before(async () => {
  await start();
  ctx.owner = await login('owner@overload.test', 'OwnerPass123!');
  const orgs = (await call(ctx.owner, 'GET', '/organisations')).body.organisations;
  ctx.A = orgs.find((o) => o.slug === 'rubiks-work');
  ctx.B = orgs.find((o) => o.slug === 'logica-work');
  ctx.C = orgs.find((o) => o.slug === 'neutrinowork');
  const mk = async (name, email, memberships) => (await call(ctx.owner, 'POST', '/users', { name, email, password: PASS, memberships })).body.user;
  ctx.prasenUser = await mk('Prasen', 'prasen@overload.test', [{ organisation: ctx.A._id, role: 'admin' }]);
  ctx.linaUser = await mk('Lina', 'lina@overload.test', [{ organisation: ctx.B._id, role: 'admin' }]);
  ctx.umaUser = await mk('Uma', 'uma@overload.test', [{ organisation: ctx.A._id, role: 'user' }]);
  ctx.prasen = await login('prasen@overload.test', PASS);
  ctx.lina = await login('lina@overload.test', PASS);
  ctx.uma = await login('uma@overload.test', PASS);
});

after(stop);

const sections = [
  { name: 'Legal', items: ['NDA signed', 'Privacy policy'] },
  { name: 'Security', items: ['SSL certificate', 'Penetration test', 'Backups'] },
];

describe('checklist templates', () => {
  test('organisation is renamed to Neura Work, slug unchanged', () => {
    assert.equal(ctx.C.name, 'Neura Work');
  });

  test('org admins create, list, update and delete templates; others cannot see them', async () => {
    const res = await call(ctx.prasen, 'POST', `/organisations/${ctx.A._id}/templates`, { name: 'Website launch', sections });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    ctx.template = res.body.template;
    assert.deepEqual(ctx.template.sections.map((s) => s.name), ['Legal', 'Security']);
    assert.equal(ctx.template.items.length, 5);

    assert.equal((await call(ctx.prasen, 'POST', `/organisations/${ctx.A._id}/templates`, { name: 'website LAUNCH', sections })).status, 409);
    assert.equal((await call(ctx.prasen, 'POST', `/organisations/${ctx.A._id}/templates`, { name: 'Bad', sections: [{ name: 'A', items: [] }] })).status, 400);
    assert.equal(
      (await call(ctx.prasen, 'POST', `/organisations/${ctx.A._id}/templates`, { name: 'Dup', sections: [{ name: 'A', items: ['x'] }, { name: 'a', items: ['y'] }] })).status,
      400
    );
    assert.equal((await call(ctx.uma, 'GET', `/organisations/${ctx.A._id}/templates`)).status, 403);
    assert.equal((await call(ctx.lina, 'GET', `/organisations/${ctx.A._id}/templates`)).status, 404);

    // Create-project picker: built-ins + own org's templates, only for its admins.
    const forA = (await call(ctx.prasen, 'GET', `/checklist-templates?organisation=${ctx.A._id}`)).body.templates.map((t) => t.name);
    assert.ok(forA.includes('Website launch') && forA.includes('Website Development'));
    const linaView = (await call(ctx.lina, 'GET', `/checklist-templates?organisation=${ctx.A._id}`)).body.templates.map((t) => t.name);
    assert.ok(!linaView.includes('Website launch'));

    const upd = await call(ctx.prasen, 'PATCH', `/organisations/${ctx.A._id}/templates/${ctx.template._id}`, {
      sections: [...sections, { name: 'Content', items: ['Copy approved'] }],
    });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.template.items.length, 6);
    assert.equal((await call(ctx.lina, 'PATCH', `/organisations/${ctx.A._id}/templates/${ctx.template._id}`, { name: 'x' })).status, 404);
  });

  test('a project created from the template gets its sections; another org cannot use it', async () => {
    const res = await call(ctx.prasen, 'POST', '/projects', {
      name: 'Shop site',
      clientName: 'Shop',
      organisation: ctx.A._id,
      projectType: ctx.template.key,
      assignedUserIds: [ctx.umaUser._id],
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    ctx.project = res.body.project;
    const items = (await call(ctx.uma, 'GET', `/projects/${ctx.project._id}/checklist`)).body.items;
    assert.deepEqual(
      items.map((i) => `${i.section}:${i.title}`),
      ['Legal:NDA signed', 'Legal:Privacy policy', 'Security:SSL certificate', 'Security:Penetration test', 'Security:Backups', 'Content:Copy approved']
    );
    // Reviewed checklist sent from the dialog keeps sections too.
    const edited = await call(ctx.prasen, 'POST', '/projects', {
      name: 'Shop 2',
      clientName: 'Shop',
      organisation: ctx.A._id,
      projectType: ctx.template.key,
      checklist: [{ title: 'Only this', section: 'Legal' }, 'Plain item'],
    });
    const items2 = (await call(ctx.prasen, 'GET', `/projects/${edited.body.project._id}/checklist`)).body.items;
    assert.deepEqual(items2.map((i) => [i.section, i.title]), [['Legal', 'Only this'], ['', 'Plain item']]);

    const foreign = await call(ctx.lina, 'POST', '/projects', { name: 'X', clientName: 'X', organisation: ctx.B._id, projectType: ctx.template.key });
    assert.equal(foreign.status, 400);

    // Members tick items but can't move them between sections.
    const item = items[0];
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${ctx.project._id}/checklist/${item._id}`, { done: true })).status, 200);
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${ctx.project._id}/checklist/${item._id}`, { section: 'Security' })).status, 403);
    const added = await call(ctx.prasen, 'POST', `/projects/${ctx.project._id}/checklist`, { title: 'DPA', section: 'Legal' });
    assert.equal(added.body.item.section, 'Legal');

    // Deleting the template keeps existing project checklists.
    assert.equal((await call(ctx.prasen, 'DELETE', `/organisations/${ctx.A._id}/templates/${ctx.template._id}`)).status, 200);
    assert.equal((await call(ctx.prasen, 'GET', `/organisations/${ctx.A._id}/templates`)).body.templates.length, 0);
    assert.equal((await call(ctx.uma, 'GET', `/projects/${ctx.project._id}/checklist`)).body.items.length, 7);
  });
});

describe('editing is for project admins (and the creator)', () => {
  test('members move tasks and tick subtasks, but cannot edit or delete an admin task', async () => {
    const pid = ctx.project._id;
    const task = (
      await call(ctx.prasen, 'POST', `/projects/${pid}/tasks`, { title: 'Deployment', subtasks: [{ title: 'Buy domain' }, { title: 'DNS' }] })
    ).body.task;

    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${task._id}`, { title: 'Hacked' })).status, 403);
    assert.equal((await call(ctx.uma, 'DELETE', `/projects/${pid}/tasks/${task._id}`)).status, 403);
    const moved = await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${task._id}`, { status: 'In Progress', order: 3 });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));
    const ticked = await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${task._id}`, {
      subtasks: task.subtasks.map((s, i) => ({ _id: s._id, title: s.title, done: i === 0 })),
    });
    assert.equal(ticked.status, 200);
    assert.equal(ticked.body.task.subtasks[0].done, true);
    const renamed = await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${task._id}`, {
      subtasks: task.subtasks.map((s) => ({ _id: s._id, title: `${s.title}!`, done: false })),
    });
    assert.equal(renamed.status, 403);
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${task._id}`, { subtasks: [] })).status, 403);

    // A member's own task stays editable by them.
    const own = (await call(ctx.uma, 'POST', `/projects/${pid}/tasks`, { title: 'Mine' })).body.task;
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/tasks/${own._id}`, { title: 'Mine, renamed' })).status, 200);
    assert.equal((await call(ctx.prasen, 'PATCH', `/projects/${pid}/tasks/${own._id}`, { title: 'Admin edit' })).status, 200);
    assert.equal((await call(ctx.uma, 'DELETE', `/projects/${pid}/tasks/${own._id}`)).status, 200);
  });

  test('events, meetings and notes follow the same rule', async () => {
    const pid = ctx.project._id;
    const now = Date.now();
    const ev = (await call(ctx.prasen, 'POST', `/projects/${pid}/events`, { title: 'Launch', start: new Date(now), end: new Date(now + 36e5) })).body.event;
    const mt = (await call(ctx.prasen, 'POST', `/projects/${pid}/meetings`, { title: 'Kickoff', startTime: new Date(now), endTime: new Date(now + 36e5) })).body.meeting;
    const nt = (await call(ctx.prasen, 'POST', `/projects/${pid}/notes`, { title: 'Brief' })).body.note;
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/events/${ev._id}`, { title: 'x' })).status, 403);
    assert.equal((await call(ctx.uma, 'DELETE', `/projects/${pid}/meetings/${mt._id}`)).status, 403);
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/notes/${nt._id}`, { title: 'x' })).status, 403);
    assert.equal((await call(ctx.prasen, 'PATCH', `/projects/${pid}/events/${ev._id}`, { title: 'Launch day' })).status, 200);
    const myNote = (await call(ctx.uma, 'POST', `/projects/${pid}/notes`, { title: 'Uma notes' })).body.note;
    assert.equal((await call(ctx.uma, 'PATCH', `/projects/${pid}/notes/${myNote._id}`, { content: 'hello' })).status, 200);
  });
});
