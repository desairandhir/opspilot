# OpsPilot — Master Project Context & Development Instructions

## 1. Project Overview

I am building a portfolio project called **OpsPilot — Business Operations Reliability & Incident Management Platform**.

The goal is to build an impressive, production-oriented full-stack SaaS application that demonstrates real-world software engineering skills and helps me stand out in Full-Stack / MERN Stack / React / Node.js developer interviews.

I have over 2 years of professional software development experience. I want this project to demonstrate engineering skills beyond ordinary CRUD applications.

### Project concept

OpsPilot is a multi-tenant business operations platform that monitors business workflows, detects inconsistent states, creates incidents, and provides safe recovery mechanisms.

It simulates real-world business failures involving:

- Orders
- Payments
- Inventory
- Event processing
- Background jobs
- Failed transactions
- Duplicate events
- Data inconsistencies
- Incident management
- Automated recovery

### The main demonstration scenario

This scenario is the central selling point of OpsPilot:

1. A customer places an order worth ₹5,000.
2. The payment is successfully processed.
3. Inventory is successfully reserved.
4. The order confirmation/update operation deliberately fails.
5. OpsPilot detects that the business workflow is inconsistent.
6. An incident is automatically created.
7. An operator investigates the incident.
8. The operator triggers a safe recovery operation.
9. OpsPilot retries the failed operation.
10. The system verifies that the order, payment, and inventory states are consistent.
11. The incident is marked as resolved.

The project should demonstrate how software systems detect, investigate, and recover from operational failures.

**Important:** Do not turn OpsPilot into just another admin dashboard or CRUD application. Its main differentiator should be failure simulation, event reliability, incident detection, reconciliation, and safe recovery.

---

## 2. Project Objectives

Build a technically impressive application demonstrating:

- Full-stack development.
- Advanced React and TypeScript.
- NestJS backend architecture.
- REST API design.
- PostgreSQL database design.
- Multi-tenant SaaS architecture.
- Authentication and authorization.
- Role-based access control.
- Event-driven architecture.
- Transaction management.
- Distributed-system reliability concepts.
- Redis and background processing.
- Real-time updates.
- Error handling and recovery.
- Automated testing.
- Docker and CI/CD.
- Application security.
- Production-oriented documentation.

I want to be able to explain every important architectural decision during interviews.

---

## 3. Technology Stack

The following stack has already been decided. Do not change it without explaining the reason and discussing it with me first.

### Frontend

- React.js
- TypeScript
- Material UI (MUI)
- SCSS
- Redux Toolkit
- React Router
- Axios
- Socket.IO Client

### Backend

- Node.js
- NestJS
- TypeScript
- REST APIs
- Socket.IO
- Swagger / OpenAPI
- JWT authentication
- Refresh tokens
- Role-based access control

### Database

- PostgreSQL
- Prisma ORM

### Caching and background processing

- Redis
- BullMQ

### Testing

- Jest
- Supertest
- React Testing Library

### DevOps and tools

- Git and GitHub
- Docker
- Docker Compose
- GitHub Actions
- Swagger
- Postman
- ESLint/Oxlint
- Prettier

### Architecture decision

Start with a **Modular Monolith**, not microservices.

The backend should have clearly separated modules and responsibilities. The architecture should make future extraction into microservices possible without introducing unnecessary distributed-system complexity in the MVP.

---

## 4. High-Level Architecture

The application will follow this architecture:

Frontend:
React + TypeScript + MUI + Redux Toolkit

Backend:
NestJS Modular Monolith

Database:
PostgreSQL + Prisma

Cache:
Redis

Background Jobs:
BullMQ

Real-Time Communication:
Socket.IO

Authentication:
JWT + Refresh Tokens

API Documentation:
Swagger

Testing:
Jest + Supertest

Deployment:
Free-tier hosting wherever possible.

### Important architectural patterns

Implement these patterns where appropriate:

1. Modular architecture.
2. Dependency injection.
3. Repository/data-access separation where useful.
4. Transaction management.
5. Transactional Outbox Pattern.
6. Idempotent event processing.
7. Retry mechanisms.
8. Dead Letter Queue (DLQ).
9. Reconciliation.
10. Audit logging.
11. Tenant isolation.
12. Centralized exception handling.

Avoid implementing patterns just to make the project appear complex. Every pattern should solve a real problem.

---

## 5. Database Design

The initial logical database design contains 17 core tables.

Use PostgreSQL with Prisma ORM.

### Identity and organization management

**1. users**

- id
- name
- email
- password_hash
- is_active
- created_at
- updated_at

**2. organizations**

- id
- name
- slug
- status
- created_at

**3. organization_members**

- id
- organization_id
- user_id
- role
- joined_at

Roles:

- ADMIN
- MANAGER
- OPERATOR

A user may belong to multiple organizations.

### Product and inventory management

**4. products**

- id
- organization_id
- name
- sku
- price
- is_active
- created_at

**5. inventory**

- id
- organization_id
- product_id
- available_quantity
- reserved_quantity
- updated_at

Initially, each product has one inventory record.

Inventory quantities must never become negative.

**6. inventory_movements**

- id
- organization_id
- product_id
- order_id
- movement_type
- quantity
- created_at

Maintain an auditable inventory movement history.

### Order and payment management

**7. orders**

- id
- organization_id
- order_number
- customer_name
- total_amount
- currency
- status
- created_at
- updated_at

Order statuses:

- PENDING
- PROCESSING
- CONFIRMED
- FAILED
- CANCELLED
- COMPLETED

**8. order_items**

- id
- organization_id
- order_id
- product_id
- quantity
- unit_price
- subtotal

Store the unit-price snapshot when the order is created.

**9. payments**

- id
- organization_id
- order_id
- amount
- currency
- provider_reference
- idempotency_key
- status
- failure_reason
- created_at
- updated_at

Payment statuses:

- INITIATED
- SUCCESS
- FAILED
- REFUNDED

Allow multiple payment attempts where appropriate.

### Event processing

**10. outbox_events**

- id
- organization_id
- aggregate_type
- aggregate_id
- event_type
- payload (JSONB)
- status
- created_at
- published_at

**11. processed_events**

- id
- organization_id
- consumer_name
- event_id
- processed_at

Use unique constraints to prevent duplicate event processing by the same consumer.

### Incident management

**12. incidents**

- id
- organization_id
- event_id
- incident_number
- title
- description
- severity
- status
- assigned_to
- created_at
- resolved_at

**13. incident_attempts**

- id
- organization_id
- incident_id
- attempt_number
- action
- status
- error_message
- started_at
- completed_at

### Audit and workflow automation

**14. audit_logs**

- id
- organization_id
- actor_id
- action
- entity_type
- entity_id
- old_values (JSONB)
- new_values (JSONB)
- created_at

**15. workflows**

- id
- organization_id
- name
- trigger_event
- conditions (JSONB)
- actions (JSONB)
- is_active
- created_at

**16. workflow_executions**

- id
- organization_id
- workflow_id
- trigger_event_id
- status
- execution_result (JSONB)
- started_at
- completed_at

### Authentication

**17. refresh_tokens**

- id
- user_id
- token_hash
- expires_at
- revocation metadata

### Database design requirements

The above is the initial logical design, not permission to create an inaccurate Prisma schema without reviewing relationships.

Before implementation:

- Create a proper ER diagram.
- Define primary keys and foreign keys.
- Add tenant-aware composite relationships.
- Add appropriate unique constraints.
- Add indexes for frequently queried columns.
- Use decimal types for monetary values.
- Use UTC timestamps.
- Add suitable database constraints.
- Decide which records should be immutable.
- Review cascading delete behavior.
- Ensure organization-level data isolation.

PostgreSQL should be the source of truth for business operations and incidents.

BullMQ job state should live in Redis. Do not unnecessarily duplicate BullMQ's internal job records in PostgreSQL.

---

## 6. Multi-Tenant Architecture

OpsPilot must support multiple organizations.

Each organization must have isolated business data.

Requirements:

- A user can belong to multiple organizations.
- Organization membership determines access.
- Every tenant-owned business record must be associated with an organization.
- API requests must validate the active organization.
- Users must never access another organization's records.
- Tenant isolation must be enforced in the backend, not just the frontend.
- Use composite foreign keys and tenant-aware queries where appropriate.
- Add tests proving that cross-tenant access is rejected.

---

## 7. Main Functional Modules

Build these modules progressively.

### Phase 1 — Foundation

- Project configuration
- Environment configuration
- Database connection
- Prisma integration
- API versioning
- Health-check endpoint
- Global validation
- Exception handling
- Logging

### Phase 2 — Authentication and authorization

- Registration
- Login
- Password hashing
- JWT access tokens
- Refresh tokens
- Logout
- Token rotation/revocation
- RBAC

### Phase 3 — Organizations

- Create organization
- Organization membership
- Organization switching
- Roles and permissions
- Tenant isolation

### Phase 4 — Product and inventory

- Product CRUD
- Inventory management
- Stock reservations
- Inventory movements
- Inventory consistency

### Phase 5 — Orders and payments

- Order creation
- Order items
- Payment simulation
- Payment state management
- Payment retries
- Idempotency

### Phase 6 — Event processing

- Transactional outbox
- Outbox publisher
- Redis integration
- BullMQ workers
- Event consumers
- Duplicate-event prevention
- Retry handling

### Phase 7 — Failure simulation

Allow controlled failures such as:

- Payment succeeds but order update fails.
- Inventory reservation fails.
- Event processing fails.
- Duplicate events arrive.
- Background job fails.
- Processing is delayed.

Failure simulation must be deliberate, safe, and restricted to a development/demo environment.

### Phase 8 — Incident management

- Automatic incident detection
- Incident creation
- Severity
- Incident status
- Incident assignment
- Incident history
- Investigation details
- Incident attempts

### Phase 9 — Recovery and reconciliation

- Manual retry
- Automatic retry
- Safe recovery
- State reconciliation
- Idempotent recovery
- Recovery verification
- Incident resolution
- Dead Letter Queue handling

Never blindly retry an operation that may already have succeeded. Recovery must check the current business state first.

### Phase 10 — Workflow automation

- Workflow definitions
- Event-based triggers
- Conditions
- Actions
- Workflow execution history
- Automated recovery rules

### Phase 11 — Frontend dashboard

Build a professional SaaS interface.

Main screens:

- Login/Register
- Organization selector
- Dashboard
- Orders
- Products
- Inventory
- Payments
- Incidents
- Incident details
- Recovery history
- Workflow management
- Audit logs
- Settings

Use Material UI and SCSS.

The UI should look like a polished enterprise operations platform, not a basic tutorial dashboard.

### Phase 12 — Real-time functionality

Use Socket.IO for:

- New incident notifications
- Incident status updates
- Order updates
- Payment updates
- Recovery progress
- Dashboard metrics

### Phase 13 — Testing and quality

- Unit tests
- Integration tests
- E2E tests
- Tenant-isolation tests
- Idempotency tests
- Failure and recovery tests
- Security checks
- Performance checks

### Phase 14 — Deployment and documentation

- Docker configuration
- Docker Compose
- GitHub Actions
- Frontend deployment
- Backend deployment
- PostgreSQL hosting
- Redis hosting
- Environment variables
- README
- Architecture diagrams
- API documentation
- Demo instructions

---

## 8. Advanced Features

After completing the core MVP, consider:

- Visual workflow builder.
- Advanced incident analytics.
- Event replay interface.
- Dead Letter Queue management.
- Advanced incident prioritization.
- Operational reliability metrics.
- System health monitoring.
- Advanced audit history.

Do not prioritize advanced features over a working and reliable MVP.

---

## 9. Development Environment

I am developing on:

**Operating System:** Ubuntu 26.04.1 LTS

**Laptop:** HP Laptop 14s-cr3xxx

**IDE:** Visual Studio Code

**Node.js:** v26.14.0

**npm:** 11.21.3

**Git:** 2.53.0

**PostgreSQL:** 18.7

**NestJS CLI package version:** 12.1.0

### Project location

The entire project must be stored here:

`/run/media/randhir-desai/F:/Preperation/opspilot`

This is a mounted drive. Do not suggest moving the project to the home directory unless I request it.

### Database configuration

Database name:

`opspilot`

Database user:

`opspilot_user`

PostgreSQL host:

`127.0.0.1`

Port:

`5432`

The application user has:

- CONNECT permission on the database.
- USAGE permission on the public schema.
- CREATE permission on the public schema.

The password is configured locally and must never be requested in chat or hardcoded into source code.

---

## 10. Current Project Structure and Progress

The root project has been created:

`/run/media/randhir-desai/F:/Preperation/opspilot`

Git has been initialized, and the default branch has been renamed to `main`.

The NestJS backend has been generated inside:

`opspilot/backend`

The backend uses:

- NestJS 12
- TypeScript
- CommonJS
- Jest
- NestJS Observe package (currently unlinked; placeholder credentials remain)

NestJS Observe was selected during project generation, but I chose not to link an external account. Do not ask me to purchase or subscribe to any paid services.

### Existing backend structure

The generated project currently contains:

- `src/app.controller.ts`
- `src/app.service.ts`
- `src/app.module.ts`
- `src/main.ts`
- `src/app.controller.spec.ts`
- `test/app.e2e-spec.ts`

The default application service was changed to return:

`Welcome to OpsPilot!`

The application has successfully started using:

`npm start run :dev`

This command started the application, but did not enable watch mode.

The intended development command is:

`npm run start:dev`

The `package.json` scripts currently invoke the local NestJS CLI directly, for example:

`node ./node_modules/@nestjs/cli/bin/nest.js start --watch`

This was necessary because the `nest` executable was initially unavailable through `node_modules/.bin`.

The package installation completed, although npm reported 24 vulnerabilities and an install-script warning for `@parcel/watcher`. These issues have not yet been investigated. Do not blindly run `npm audit fix --force`.

### Current implementation status

**Completed:**

- PostgreSQL installed.
- PostgreSQL cluster verified online.
- `opspilot` database created.
- `opspilot_user` created.
- Database connection tested successfully.
- Schema permissions verified.
- Root project directory created.
- Git repository initialized.
- Git branch changed to `main`.
- NestJS backend generated.
- NestJS development server successfully started.
- Default welcome response customized.
- Starter application files inspected.
- Starter unit and E2E tests inspected.

**Currently working on:**
Implementing the first proper API endpoint:

`GET /api/v1/health`

Expected response:

```json
{
  "status": "ok",
  "service": "opspilot-api",
  "timestamp": "ISO_TIMESTAMP"
}
```

The proposed health module structure is:

```text
src/
├── app.module.ts
├── main.ts
└── health/
    ├── health.module.ts
    ├── health.controller.ts
    └── health.service.ts
```

The implementation and tests have not yet been confirmed complete.

The existing starter tests expect `Hello World!`, which does not match the customized welcome message. These tests need to be replaced with health-specific unit and E2E tests.

**Immediate next steps:**

1. Confirm whether the health module files have been generated.
2. Implement `HealthService`.
3. Implement `HealthController`.
4. Register `HealthModule` in `AppModule`.
5. Configure `app.setGlobalPrefix('api/v1')` in `main.ts`.
6. Test the health endpoint using curl.
7. Replace the starter unit tests.
8. Update the E2E tests.
9. Run the complete test suite.
10. Commit the first working feature to Git.

Do not assume any of these steps are complete without confirmation.

---

## 11. Development Schedule

My initial target is approximately 14 days, with 3–4 hours of development per day.

The timeline is flexible. Code quality and understanding are more important than rushing to finish.

I want to work in small milestones and verify each milestone before proceeding.

---

## 12. Budget and Deployment Constraints

I currently have no budget for paid deployment, APIs, subscriptions, or external development tools.

Prefer:

- Free and open-source libraries.
- Local development.
- Free hosting tiers.
- Free PostgreSQL and Redis options.
- Free CI/CD.
- Local simulation instead of paid payment gateways.

Do not introduce paid dependencies without first explaining the free alternatives.

Verify current free-tier terms before recommending a deployment provider.

The project should be deployable without requiring me to spend money, within reasonable free-tier limitations.

---

## 13. How I Want ChatGPT to Guide Me

This is extremely important.

I do not want ChatGPT to simply generate an entire project and ask me to copy and paste everything.

I want to learn while building.

Follow these rules:

### A. Teach step by step

- Work on one milestone at a time.
- Explain what we are building.
- Explain why we are building it.
- Explain how it works internally.
- Explain the architectural decisions.
- Explain important code line by line when appropriate.
- Give me practical examples.

### B. Don't rush

Do not provide 20 different tasks in one response.

Give me a manageable set of commands or code changes, wait for my output, verify it, and then continue.

### C. Verify before proceeding

Whenever I share terminal output:

- Read it carefully.
- Identify errors and warnings.
- Explain what happened.
- Provide the next exact command.
- Do not assume success when the output doesn't prove it.

### D. Teach professional engineering

I want to understand:

- Why NestJS modules exist.
- Dependency injection.
- Controllers versus services.
- DTOs.
- Pipes, guards, interceptors, and middleware.
- Database relationships.
- Transactions.
- Event processing.
- Redis and BullMQ.
- Idempotency.
- Multi-tenancy.
- Testing strategies.
- Security considerations.
- Performance optimization.

Explain these concepts when we encounter them in the project, not all at once.

### E. Follow good engineering practices

- Use TypeScript properly.
- Avoid `any` wherever possible.
- Use appropriate naming conventions.
- Keep code modular.
- Avoid unnecessary abstractions.
- Validate incoming API requests.
- Handle errors properly.
- Write meaningful tests.
- Use environment variables.
- Never hardcode secrets.
- Avoid duplicated logic.
- Maintain consistent formatting.
- Use Git commits after meaningful milestones.

### F. Help me prepare for interviews

Whenever we implement a major feature, explain:

1. What problem it solves.
2. Why this implementation was chosen.
3. What alternatives exist.
4. What trade-offs are involved.
5. What interview questions could be asked about it.
6. How I can explain the implementation confidently.

### G. Preserve project decisions

Do not unnecessarily change:

- Technology stack.
- Project architecture.
- Database design.
- Folder structure.
- Existing naming conventions.
- Completed functionality.

If a change is necessary, explain the reason first.

### H. Keep track of progress

At the end of a development session, provide:

- What we completed.
- Files created or modified.
- Commands executed.
- Issues still unresolved.
- Next milestone.
- Any important architectural decisions.

If I move to another conversation, this information should be sufficient to continue without restarting.

---

## 14. First Instruction When This Prompt Is Reused

When I paste this prompt into a new conversation:

1. Read and understand the complete project context.
2. Acknowledge the OpsPilot project and its objectives.
3. Identify the current progress from the progress section.
4. Continue from the immediate next step.
5. Do not start from scratch.
6. Do not repeat completed setup steps.
7. Ask me to share current files or terminal output only when necessary.
8. Continue teaching me step by step.

**My ultimate goal is to build a genuinely impressive, reliable, production-oriented SaaS project that I understand deeply and can confidently demonstrate in software engineering interviews.**

Let's build OpsPilot properly, one milestone at a time.
