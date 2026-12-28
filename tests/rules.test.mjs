/**
 * @file rules.test.mjs
 * Checks database.rules.json against the local Firebase emulator.
 * Run with: npm run test:rules
 */
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, test } from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';

const PROJECT_ID = 'demo-join';
const BOT_UID = 'BTzeEafs9QXrDCiVB49RZb8oJ753';
const MEMBER_UID = 'member-1';
const GUEST_UID = 'guest-1';
const DAY = '2026-12-27';
const MAX_TITLE_LENGTH = 120;
const MAX_DESCRIPTION_LENGTH = 2000;
const MAX_NAME_LENGTH = 80;
const MAX_EMAIL_LENGTH = 254;
const MAX_PHONE_LENGTH = 30;
const MAX_LIST_ENTRIES = 100;
const MAX_ID_LENGTH = 128;
const EMOJI_UNITS = 2;

const MANUAL_TICKET = {
    title: 'Password reset',
    description: 'Users need a way to reset their password.',
    dueDate: '2027-01-15',
    priority: 'medium',
    category: 'user-story',
    status: 'todo',
    creator: { type: 'intern', name: 'Member One', email: 'member@example.com', uid: MEMBER_UID },
    createdAt: 1798329600000
};

const CONTACT = { name: 'Bea Example', email: 'bea@example.com', phone: '+49 111 222 333', color: '#FF7A00', createdAt: 1798329600000 };
const ASSIGNEE = { id: 'contact1', name: 'Anna Example', color: '#FF7A00', initials: 'AE' };

const MAIL_TICKET = {
    title: 'Export tickets as CSV',
    description: 'A stakeholder asks for a CSV export. This ticket was AI-generated.',
    dueDate: '',
    priority: 'low',
    category: 'user-story',
    status: 'triage',
    creator: { type: 'extern', name: 'Sender One', email: 'sender@example.org' },
    aiGenerated: true,
    createdAt: 1798329600000
};

const SEED = {
    tasks: { manual1: MANUAL_TICKET, mail1: MAIL_TICKET, listed1: { ...MANUAL_TICKET, subtasks: [{ title: 'Step', completed: false }], assignedTo: [ASSIGNEE, { id: 'contact2', name: 'Bea Example' }] } },
    contacts: { contact1: { name: 'Anna Example', email: 'anna@example.com' } },
    users: { [MEMBER_UID]: { name: 'Member One', email: 'member@example.com' } },
    requestCounter: { [DAY]: 10 },
    statusMails: { mail1: { status: 'todo', day: DAY, count: 5 } },
    statusMailCounter: { [DAY]: 15 },
    noticeCounter: { [DAY]: 20 }
};

const INCREMENT = { '.sv': { increment: 1 } };

/**
 * One rule check: who does what on which path, and whether the rules must allow it.
 * @typedef {[name: string, who: string, action: string, path: string, data: unknown, allowed: boolean]} RuleCase
 */

/** @type {RuleCase[]} */
const CASES = [
    ['visitor cannot read tasks', 'visitor', 'get', 'tasks', null, false],
    ['visitor cannot write contacts', 'visitor', 'set', 'contacts/new1', { name: 'X' }, false],
    ['visitor can read the request counter', 'visitor', 'get', `requestCounter/${DAY}`, null, true],
    ['guest can read tasks', 'guest', 'get', 'tasks', null, true],
    ['guest can write contacts', 'guest', 'set', 'contacts/new1', { name: 'X' }, true],
    ['member reads the own profile', 'member', 'get', `users/${MEMBER_UID}`, null, true],
    ['guest cannot read a foreign profile', 'guest', 'get', `users/${MEMBER_UID}`, null, false],

    ['member creates a ticket', 'member', 'set', 'tasks/new1', MANUAL_TICKET, true],
    ['guest creates a ticket', 'guest', 'set', 'tasks/new1', { ...MANUAL_TICKET, creator: { type: 'intern', name: 'Guest', uid: GUEST_UID } }, true],
    ['bot creates a mail ticket', 'bot', 'set', 'tasks/new1', MAIL_TICKET, true],
    ['guest edits a ticket', 'guest', 'update', 'tasks/manual1', { title: 'New title', description: '', dueDate: '', priority: 'urgent', subtasks: [{ title: 'Step', completed: false }], assignedTo: [{ id: 'contact1', name: 'Anna Example' }] }, true],
    ['guest moves a ticket', 'guest', 'update', 'tasks/manual1', { status: 'done' }, true],
    ['guest ticks a subtask', 'guest', 'set', 'tasks/manual1/subtasks/0', { title: 'Step', completed: true }, true],
    ['guest deletes a ticket', 'guest', 'remove', 'tasks/manual1', null, true],
    ['member changes the address of a manual ticket', 'member', 'set', 'tasks/manual1/creator/email', 'new@example.com', true],

    ['ticket id with a space is rejected', 'guest', 'set', 'tasks/bad id', MANUAL_TICKET, false],
    ['ticket without creator is rejected', 'guest', 'set', 'tasks/new1', { ...MANUAL_TICKET, creator: null }, false],
    ['unknown status is rejected', 'guest', 'update', 'tasks/manual1', { status: 'archived' }, false],
    ['unknown ticket field is rejected', 'guest', 'update', 'tasks/manual1', { hack: 'x' }, false],

    ['title with 120 characters is accepted', 'guest', 'update', 'tasks/manual1', { title: 'a'.repeat(MAX_TITLE_LENGTH) }, true],
    ['title with 120 umlauts is accepted', 'guest', 'update', 'tasks/manual1', { title: 'ä'.repeat(MAX_TITLE_LENGTH) }, true],
    ['title with 60 emoji is accepted', 'guest', 'update', 'tasks/manual1', { title: '🙂'.repeat(MAX_TITLE_LENGTH / EMOJI_UNITS) }, true],
    ['title with 121 characters is rejected', 'guest', 'update', 'tasks/manual1', { title: 'a'.repeat(MAX_TITLE_LENGTH + 1) }, false],
    ['title as a number is rejected', 'guest', 'update', 'tasks/manual1', { title: 5 }, false],
    ['title as an object is rejected', 'guest', 'set', 'tasks/manual1/title/deep', 'x', false],
    ['description with 2000 characters is accepted', 'guest', 'update', 'tasks/manual1', { description: 'a'.repeat(MAX_DESCRIPTION_LENGTH) }, true],
    ['description with 2001 characters is rejected', 'guest', 'update', 'tasks/manual1', { description: 'a'.repeat(MAX_DESCRIPTION_LENGTH + 1) }, false],
    ['due date as an object is rejected', 'guest', 'set', 'tasks/manual1/dueDate', { a: 1 }, false],
    ['created date as text is rejected', 'guest', 'update', 'tasks/manual1', { createdAt: 'now' }, false],

    ['creator as plain text is rejected', 'guest', 'update', 'tasks/manual1', { creator: 'x'.repeat(MAX_NAME_LENGTH + 1) }, false],
    ['creator without name is rejected', 'guest', 'set', 'tasks/manual1/creator', { type: 'intern' }, false],
    ['creator name with 81 characters is rejected', 'guest', 'update', 'tasks/manual1/creator', { name: 'a'.repeat(MAX_NAME_LENGTH + 1) }, false],
    ['unknown creator field is rejected', 'guest', 'update', 'tasks/manual1/creator', { hack: 'x' }, false],
    ['unknown creator type is rejected', 'guest', 'update', 'tasks/manual1/creator', { type: 'admin' }, false],

    ['guest cannot create an AI ticket', 'guest', 'set', 'tasks/new1', MAIL_TICKET, false],
    ['guest cannot mark a ticket as AI-generated', 'guest', 'update', 'tasks/manual1', { aiGenerated: true }, false],
    ['guest cannot change the address of a mail ticket', 'guest', 'set', 'tasks/mail1/creator/email', 'evil@example.net', false],
    ['guest cannot replace the creator of a mail ticket', 'guest', 'set', 'tasks/mail1/creator', { type: 'extern', name: 'Sender One', email: 'evil@example.net' }, false],
    ['guest cannot drop the AI mark and change the address in one write', 'guest', 'update', 'tasks/mail1', { aiGenerated: null, 'creator/email': 'evil@example.net' }, false],
    ['bot can change the address of a mail ticket', 'bot', 'set', 'tasks/mail1/creator/email', 'other@example.org', true],

    ['guest cannot write the request counter', 'guest', 'set', `requestCounter/${DAY}`, 1, false],
    ['bot can lower the request counter', 'bot', 'set', `requestCounter/${DAY}`, 9, true],
    ['request counter stops at 10', 'bot', 'set', `requestCounter/${DAY}`, INCREMENT, false],

    ['guest cannot read the mail state of a ticket', 'guest', 'get', 'statusMails/mail1', null, false],
    ['bot stores the mail state of a ticket', 'bot', 'set', 'statusMails/mail1', { status: 'done', day: DAY, count: 5 }, true],
    ['mail state stops at 5 mails per ticket', 'bot', 'set', 'statusMails/mail1', { status: 'done', day: DAY, count: 6 }, false],
    ['mail state takes no unknown field', 'bot', 'set', 'statusMails/mail1', { status: 'done', day: DAY, count: 1, hack: 'x' }, false],
    ['status mail counter stops at 15', 'bot', 'set', `statusMailCounter/${DAY}`, INCREMENT, false],
    ['guest cannot read the status mail counter', 'guest', 'get', `statusMailCounter/${DAY}`, null, false],

    ['bot starts the notice counter of a new day', 'bot', 'set', 'noticeCounter/2026-12-28', INCREMENT, true],
    ['notice counter stops at 20', 'bot', 'set', `noticeCounter/${DAY}`, INCREMENT, false],
    ['guest cannot read the notice counter', 'guest', 'get', `noticeCounter/${DAY}`, null, false],
    ['guest cannot write the notice counter', 'guest', 'set', 'noticeCounter/2026-12-28', 1, false],

    ['contacts as plain text are rejected', 'guest', 'set', 'contacts', 'x'.repeat(500), false],
    ['tickets as plain text are rejected', 'guest', 'set', 'tasks', 'x'.repeat(500), false],
    ['creator address as an object is rejected', 'guest', 'set', 'tasks/manual1/creator/email', { a: 1 }, false],
    ['creator address with 255 characters is rejected', 'member', 'set', 'tasks/manual1/creator/email', 'a'.repeat(MAX_EMAIL_LENGTH + 1), false],

    ['guest creates a full contact', 'guest', 'set', 'contacts/new1', CONTACT, true],
    ['guest edits a contact', 'guest', 'update', 'contacts/contact1', { name: 'Anna B', email: '', phone: '', color: '#abc' }, true],
    ['guest deletes a contact', 'guest', 'remove', 'contacts/contact1', null, true],
    ['guest deletes a contact together with its assignments', 'guest', 'update', '', { 'contacts/contact1': null, 'tasks/listed1/assignedTo': [{ id: 'contact2', name: 'Bea Example' }] }, true],
    ['contact name with 80 characters is accepted', 'guest', 'update', 'contacts/contact1', { name: 'a'.repeat(MAX_NAME_LENGTH) }, true],
    ['contact name with 81 characters is rejected', 'guest', 'update', 'contacts/contact1', { name: 'a'.repeat(MAX_NAME_LENGTH + 1) }, false],
    ['contact without name is rejected', 'guest', 'set', 'contacts/new1', { email: 'bea@example.com' }, false],
    ['contact as plain text is rejected', 'guest', 'set', 'contacts/new1', 'x', false],
    ['contact email with 255 characters is rejected', 'guest', 'update', 'contacts/contact1', { email: 'a'.repeat(MAX_EMAIL_LENGTH + 1) }, false],
    ['contact phone with 30 characters is accepted', 'guest', 'update', 'contacts/contact1', { phone: '1'.repeat(MAX_PHONE_LENGTH) }, true],
    ['contact phone with 31 characters is rejected', 'guest', 'update', 'contacts/contact1', { phone: '1'.repeat(MAX_PHONE_LENGTH + 1) }, false],
    ['contact phone as a number is rejected', 'guest', 'update', 'contacts/contact1', { phone: 49111 }, false],
    ['contact color without hash is rejected', 'guest', 'update', 'contacts/contact1', { color: 'red' }, false],
    ['contact color with 9 hex digits is rejected', 'guest', 'update', 'contacts/contact1', { color: '#123456789' }, false],
    ['contact created date as text is rejected', 'guest', 'update', 'contacts/contact1', { createdAt: 'now' }, false],
    ['unknown contact field is rejected', 'guest', 'update', 'contacts/contact1', { hack: 'x' }, false],

    ['guest assigns a full contact entry', 'guest', 'set', 'tasks/manual1/assignedTo', [ASSIGNEE], true],
    ['guest clears the assigned contacts', 'guest', 'set', 'tasks/manual1/assignedTo', [], true],
    ['assigned contacts as plain text are rejected', 'guest', 'set', 'tasks/manual1/assignedTo', 'x'.repeat(500), false],
    ['assigned contact as plain text is rejected', 'guest', 'set', 'tasks/manual1/assignedTo', ['Anna Example'], false],
    ['assigned contact without id is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { name: 'Anna Example' }, false],
    ['assigned contact id with 129 characters is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { ...ASSIGNEE, id: 'a'.repeat(MAX_ID_LENGTH + 1) }, false],
    ['assigned contact color without hash is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { ...ASSIGNEE, color: 'red' }, false],
    ['assigned contact name with 81 characters is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { ...ASSIGNEE, name: 'a'.repeat(MAX_NAME_LENGTH + 1) }, false],
    ['assigned contact initials with 5 characters are rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { ...ASSIGNEE, initials: 'ABCDE' }, false],
    ['unknown assigned contact field is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/0', { ...ASSIGNEE, hack: 'x' }, false],
    ['assigned contact at index 99 is accepted', 'guest', 'set', `tasks/manual1/assignedTo/${MAX_LIST_ENTRIES - 1}`, ASSIGNEE, true],
    ['assigned contact at index 100 is rejected', 'guest', 'set', `tasks/manual1/assignedTo/${MAX_LIST_ENTRIES}`, ASSIGNEE, false],
    ['assigned contact at index 01 is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/01', ASSIGNEE, false],
    ['assigned contact under a text key is rejected', 'guest', 'set', 'tasks/manual1/assignedTo/first', ASSIGNEE, false],

    ['subtask title with 120 characters is accepted', 'guest', 'set', 'tasks/manual1/subtasks/0', { title: 'a'.repeat(MAX_TITLE_LENGTH), completed: false }, true],
    ['subtask title with 121 characters is rejected', 'guest', 'set', 'tasks/manual1/subtasks/0', { title: 'a'.repeat(MAX_TITLE_LENGTH + 1), completed: false }, false],
    ['subtask without title is rejected', 'guest', 'set', 'tasks/manual1/subtasks/0', { completed: true }, false],
    ['guest ticks only the state of a subtask', 'guest', 'set', 'tasks/listed1/subtasks/0/completed', true, true],
    ['state of a missing subtask is rejected', 'guest', 'set', 'tasks/listed1/subtasks/5/completed', true, false],
    ['subtask as plain text is rejected', 'guest', 'set', 'tasks/manual1/subtasks', ['Step'], false],
    ['subtasks as plain text are rejected', 'guest', 'set', 'tasks/manual1/subtasks', 'x'.repeat(500), false],
    ['subtask state as text is rejected', 'guest', 'set', 'tasks/manual1/subtasks/0', { title: 'Step', completed: 'yes' }, false],
    ['unknown subtask field is rejected', 'guest', 'set', 'tasks/manual1/subtasks/0', { title: 'Step', completed: false, hack: 'x' }, false],
    ['removing a contact from two tickets in one write is accepted', 'guest', 'update', '', { 'tasks/manual1/assignedTo': [ASSIGNEE], 'tasks/mail1/assignedTo': null }, true],
    ['subtask at index 01 is rejected', 'guest', 'set', 'tasks/manual1/subtasks/01', { title: 'Step', completed: false }, false],
    ['subtask at index 100 is rejected', 'guest', 'set', `tasks/manual1/subtasks/${MAX_LIST_ENTRIES}`, { title: 'Step', completed: false }, false]
];

/** @type {import('@firebase/rules-unit-testing').RulesTestEnvironment} */
let testEnvironment;

/**
 * Opens the database as one of the test users.
 * @param {string} who - visitor, guest, member or bot.
 * @returns {import('firebase/compat/app').default.database.Database} Database seen by that user.
 */
function openDatabase(who) {
    const uids = { guest: GUEST_UID, member: MEMBER_UID, bot: BOT_UID };
    const context = who === 'visitor'
        ? testEnvironment.unauthenticatedContext()
        : testEnvironment.authenticatedContext(uids[who]);
    return context.database();
}

/**
 * Runs the database call of one rule case.
 * @param {RuleCase} ruleCase - Case to run.
 * @returns {Promise<unknown>} Promise of the read or write.
 */
function runCase([, who, action, path, data]) {
    const database = openDatabase(who);
    const reference = path ? database.ref(path) : database.ref();
    if (action === 'get') return reference.get();
    if (action === 'remove') return reference.remove();
    return reference[action](data);
}

before(async () => {
    testEnvironment = await initializeTestEnvironment({
        projectId: PROJECT_ID,
        database: { rules: readFileSync('database.rules.json', 'utf8') }
    });
});

beforeEach(async () => {
    await testEnvironment.withSecurityRulesDisabled(async (context) => {
        await context.database().ref().set(SEED);
    });
});

after(async () => {
    await testEnvironment.cleanup();
});

for (const ruleCase of CASES) {
    const [name, , , , , allowed] = ruleCase;
    test(name, async () => {
        await (allowed ? assertSucceeds(runCase(ruleCase)) : assertFails(runCase(ruleCase)));
    });
}
