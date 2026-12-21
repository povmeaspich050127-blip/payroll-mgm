# Payroll MGM

## DFD
```mermaid
flowchart LR
  A[Admin/HR] -->|employee, amounts| P((Payroll system))
  P <--> D[(PostgreSQL)]
  P -->|net pay, status| A
```
Net pay = basic + allowance - tax - deduction

## Run (Node 20.6+, PostgreSQL)
1. `createdb payroll && psql -d payroll -f schema.sql`
2. `cp .env.example .env` and edit it
3. `npm install && npm start`, then open http://localhost:3000

Set the tax rate: `UPDATE settings SET tax_percent = 5;` (sample value only)
