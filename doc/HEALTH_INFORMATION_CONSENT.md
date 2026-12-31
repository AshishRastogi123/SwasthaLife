# Health Information Consent

## Overview

SwasthaLife includes a patient health-information acknowledgement gate for features that use symptoms or health details.

The gate is implemented in `frontend/src/components/HealthConsentGate.jsx` and is applied to protected patient features that require it.

## Backend

Relevant files:

- `backend/models/HealthConsent.js`
- `backend/controllers/healthConsentController.js`
- `backend/routes/healthConsentRoutes.js`
- `backend/middleware/requireCurrentHealthConsent.js`
- `backend/config/healthConsent.js`
- `backend/test/healthConsent.test.js`

The API is mounted at `/api/consent`:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/consent/health` | Read the current patient's consent state |
| `PUT` | `/api/consent/health` | Create or update the patient's consent state |

Both routes require an authenticated `PATIENT` account.

## Stored data

`HealthConsent` stores:

- `userId`: unique patient reference
- `consentStatus`: acknowledgement state
- `consentTimestamp`: when the state was set
- `consentVersion`: the acknowledgement version
- Mongoose `createdAt` and `updatedAt` timestamps

Consent is valid only if its stored version matches the backend's current consent version.

## Frontend behavior

While consent is loading, the gate displays a loading state.

Before continuing, a patient must:

- Read the use-of-health-information notice
- Read the medical disclaimer
- Review links to the Privacy Policy and Terms of Service
- Check the acknowledgement checkbox

The Continue button remains disabled until the checkbox is selected.

The backend is responsible for persisting consent. A frontend status or checkbox alone does not grant consent.

## Privacy behavior

The consent notice explains that submitted health information may be saved for the patient's health history and relevant care workflows.

The chatbot notice explains that chatbot messages may be processed by the configured medical chatbot service and warns users not to include identifying information.

Patients can withdraw acknowledgement from the Privacy Policy workflow.

## Protected features

Consent is currently integrated around patient prediction and assessment workflows through `HealthConsentGate`, including routes wrapped in `App.jsx`.
