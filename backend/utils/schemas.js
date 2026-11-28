const { z } = require('zod');
const mongoose = require('mongoose');
const { TASK_STATUSES } = require('../models/Task');

const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), { message: 'Invalid id' });

const optionalDate = z
  .preprocess((v) => (v === '' || v === undefined ? undefined : v), z.coerce.date().nullable())
  .optional();

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password is too long');

const name = z.string().trim().min(2, 'Name must be at least 2 characters').max(80);
const email = z.string().trim().toLowerCase().email('Enter a valid email address');

// ---- Auth ----
const login = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

// ---- Users ----
const userCreate = z.object({
  name,
  email,
  password,
  role: z.enum(['admin', 'user']).default('user'),
  organisations: z.array(objectId).default([]),
  projectIds: z.array(objectId).optional(),
});

const userUpdate = z.object({
  name: name.optional(),
  email: email.optional(),
  password: z.union([password, z.literal('')]).optional(),
  role: z.enum(['admin', 'user']).optional(),
  organisations: z.array(objectId).optional(),
  projectIds: z.array(objectId).optional(),
});

// ---- Projects ----
const projectBase = {
  name: z.string().trim().min(1, 'Project name is required').max(120),
  description: z.string().max(5000).optional(),
  clientName: z.string().trim().min(1, 'Client name is required').max(120),
  organisation: objectId,
};

const projectCreate = z.object({
  ...projectBase,
  description: projectBase.description.default(''),
  assignedUserIds: z.array(objectId).optional(),
});

const projectUpdate = z
  .object({
    name: projectBase.name.optional(),
    description: projectBase.description,
    clientName: projectBase.clientName.optional(),
    organisation: objectId.optional(),
  })
  .strict();

const projectListQuery = z.object({
  organisation: objectId.optional(),
});

const assign = z.object({
  userIds: z.array(objectId).min(1, 'Select at least one user'),
});

// ---- Tasks ----
const taskCreate = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().max(5000).default(''),
  status: z.enum(TASK_STATUSES).default('To Do'),
  assignee: objectId.nullable().optional(),
  dueDate: optionalDate,
  order: z.number().finite().optional(),
});

const taskUpdate = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200).optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  assignee: objectId.nullable().optional(),
  dueDate: optionalDate,
  order: z.number().finite().optional(),
});

// ---- Meetings ----
const link = z.union([z.string().trim().url('Enter a valid URL (https://…)').max(500), z.literal('')]);

const meetingCreate = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(200),
    description: z.string().max(5000).default(''),
    startTime: z.coerce.date(),
    endTime: z.coerce.date(),
    link: link.default(''),
    attendees: z.array(objectId).default([]),
  })
  .refine((m) => m.endTime > m.startTime, {
    message: 'End time must be after start time',
    path: ['endTime'],
  });

const meetingUpdate = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200).optional(),
  description: z.string().max(5000).optional(),
  startTime: z.coerce.date().optional(),
  endTime: z.coerce.date().optional(),
  link: link.optional(),
  attendees: z.array(objectId).optional(),
});

module.exports = {
  objectId,
  login,
  userCreate,
  userUpdate,
  projectCreate,
  projectUpdate,
  projectListQuery,
  assign,
  taskCreate,
  taskUpdate,
  meetingCreate,
  meetingUpdate,
};
