# CloudNotes SSM production deployment setup

This branch prepares a replacement for GitHub-runner SSH/SCP deployment using GitHub OIDC, private S3 release staging, and AWS Systems Manager Run Command. It does not modify the EC2 instance, security group, or running application.

## Production identifiers
- AWS account: `649089875078`
- Region: `ap-southeast-2`
- EC2 instance: `i-07f147ce3e567bedb`
- Repository: `SharadPal21/Cloud-Based-Notes-ToDo-App`
- GitHub environment: `production`

## AWS setup required
1. Create a dedicated private S3 bucket in ap-southeast-2. Do not reuse the database-backup bucket. Enable Block Public Access, default SSE-S3, versioning, and a 30-day lifecycle expiration for `deployments/`.
2. Confirm the IAM OIDC provider `arn:aws:iam::649089875078:oidc-provider/token.actions.githubusercontent.com` exists; do not create a duplicate. If absent, create it with audience `sts.amazonaws.com`.
3. Create `CloudNotesGitHubActionsDeployRole` with trust restricted to `repo:SharadPal21/Cloud-Based-Notes-ToDo-App:environment:production`.
4. Grant that role S3 PutObject only to `arn:aws:s3:::YOUR-DEDICATED-BUCKET/deployments/*`, `ssm:SendCommand` only to instance `i-07f147ce3e567bedb` and document `AWS-RunShellScript`, and `ssm:GetCommandInvocation` for polling.
5. Attach a separate policy granting the existing `CloudNotesEC2S3BackupRole` only `s3:GetObject` on the same deployment prefix. Preserve its existing policies.
6. Add production environment variables: `AWS_REGION=ap-southeast-2`, `AWS_DEPLOY_ROLE_ARN=arn:aws:iam::649089875078:role/CloudNotesGitHubActionsDeployRole`, `CLOUDNOTES_DEPLOY_BUCKET=YOUR-DEDICATED-BUCKET`, `CLOUDNOTES_INSTANCE_ID=i-07f147ce3e567bedb`, `CLOUDNOTES_PUBLIC_HOST=54.253.189.35`.
7. Retain the six existing `VITE_FIREBASE_*` repository variables. No SSH private key or known-hosts secret is needed.

## Rollout safeguards
- Confirm SSM remains Online and `AmazonSSMManagedInstanceCore` remains attached.
- Before first production deployment, verify the newest DLM snapshot is Completed and correctly tagged.
- Keep the workflow manual, require Firebase prerequisite confirmation, and use the `production` environment approval gate.
- Preserve remote preflight, JAR/frontend backup, rollback, backend health, and nginx checks.
- Do not merge or dispatch a production deployment until the AWS prerequisites are complete and reviewed.
