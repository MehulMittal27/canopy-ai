# Architecture

This is the plan for the new Canopy. The parts are built step by step.

## The short version

Canopy runs in two places.

- **The shared platform** runs in the cloud, in AWS Frankfurt. It collects public news and funding calls once for all NGOs. Each NGO sees only its own data.
- **The private node** runs on the NGO's own server. It reads emails and documents and translates them there.

One rule holds the two together: **the node calls out, and nobody calls in.** No email and no document leaves the NGO's server.

A second rule protects trust: fixed rules decide the rating, not the AI. When a call does not state something, Canopy says "not stated" and never guesses.

## The picture

```mermaid
flowchart LR
  sources["Public pages:<br/>news and funding calls"] --> collectors
  subgraph platform["Shared platform, AWS Frankfurt"]
    collectors["Collectors"] --> workers["Queue and workers"]
    workers <--> gateway["AI gateway"]
    workers --> db[("Database")]
    db --> api["API"]
    api --> web["Web app"]
  end
  subgraph ngo["Server of the NGO"]
    node["Private node"] <--> model["Local AI model"]
    node <--> files["Emails and documents"]
  end
  node -- "status only" ---> api
  people(["People of the NGO"]) --> web
  people --> node
```

Public pages go in on the left. Private emails and documents stay on the NGO's server. The only line between the two carries a status such as "job done".

## What runs where

| Part | Where | What it does | Built with |
| --- | --- | --- | --- |
| Collectors | AWS | Fetch news and calls on a schedule, once for all NGOs | Python containers on ECS, scheduler |
| Queue and workers | AWS | Remove duplicates, filter, translate public texts, check each call against the five criteria | Job queue, Python |
| AI gateway | AWS | The only door to the AI model, with limits and logs | Amazon Bedrock |
| Database | AWS | News, calls, ratings, settings. Every row belongs to one NGO | Postgres on RDS, row-level security |
| API | AWS | Serves the web app and the private node | FastAPI |
| Web app | AWS | Home, funding, news, applications, settings | React, TypeScript, S3 and CloudFront |
| Log in | AWS | One log in per person, roles per NGO | Keycloak |
| Private node | NGO server | Reads emails, translates documents, keeps the results | Containers, a local AI model |

## What never leaves the NGO's server

- Emails: text, subject, sender, attachments
- Documents that people upload for translation, and their translations
- Names and contact details found in them
- Passwords and mailbox access

The node may send only this: "job done" or "job failed", how many items it handled, its version, and whether it is healthy.

A mailbox is connected only after the board of the NGO has agreed in writing.

## How data flows

**A public funding call**

1. At night the collectors fetch the pages of all sources.
2. Cheap filters come first: duplicates, wrong language, wrong topic, closed calls.
3. The AI model finds the passages for the five criteria: country, theme, amount, who can apply, deadline.
4. Fixed rules turn the passages into a rating for each NGO. A missing passage becomes "not stated".
5. In the morning the page is ready. Every rating links to its passage.

**A private document**

1. A person opens the page of the private node and uploads a report.
2. The local model translates it on the NGO's server.
3. The result stays there. The platform learns only that the job is done.

## Open decisions

| Question | Suggestion |
| --- | --- |
| Which local model? | Test two on a real server with French and German reports, then choose |
| Where do people open private results? | On a small page that the node serves itself, not in the cloud app |
