# CloudNotes SSM production deployment setup

This branch prepares a replacement for GitHub-runner SSH/SCP deployment using GitHub OIDC, private S3 release staging, and AWS Systems Manager Run Command. It does not modify the EC2 instance, security group, or running application.

## Production identifiers
- AWS account: `649089875078`
- Region: `ap-southeast-2`
- EC2 instance: `i-07f147ce3e567bedb`
- Repository: `SharadPal21/Cloud-Based-Notes-ToDo-App`
- GitHub environment: `production`

## AWS setup required
1. Create a dedicated private S3 bucket in ap-southeast-2. Do not reuse the database-backup bucket. Enable all four Block Public Access settings, default SSE-S3 encryption, versioning, and a 30-day lifecycle expiration for `deployments/`.
2. Confirm the IAM OIDC provider `arn:aws:iam::649089875078:oidc-provider/token.actions.githubusercontent.com` exists; do not create a duplicate. If absent, create it with audience `sts.amazonaws.com`.
3. Create `CloudNotesGitHubActionsDeployRole` using `infra/iam/github-actions-deploy-trust-policy.json`. Its trust is restricted to this repository's `production` environment and the `refs/heads/main` ref.
4. Attach `infra/iam/github-actions-deploy-permissions-policy.json` as an inline policy after replacing the bucket placeholder. It permits object upload (including multipart upload abort/list-parts), SSM command dispatch only to the named EC2 instance and `AWS-RunShellScript` document, and command-invocation polling. `ssm:GetCommandInvocation` uses Resource `*` because the command ID is generated at runtime.
5. Attach `infra/iam/ec2-deployment-s3-read-policy.json` to the existing `CloudNotesEC2S3BackupRole`, after replacing the bucket placeholder. It grants only `s3:GetObject` on the deployment prefix. Preserve all existing role policies.
6. Add production environment variables: `AWS_REGION=ap-southeast-2`, `AWS_DEPLOY_ROLE_ARN=arn:aws:iam::649089875078:role/CloudNotesGitHubActionsDeployRole`, `CLOUDNOTES_DEPLOY_BUCKET=YOUR-DEDICATED-BUCKET`, `CLOUDNOTES_INSTANCE_ID=i-07f147ce3e567bedb`, `CLOUDNOTES_PUBLIC_HOST=54.253.189.35`.
7. Retain the six existing `VITE_FIREBASE_*` repository variables. No SSH private key or known-hosts secret is needed by the intended SSM workflow.

## Rollout safeguards
- Confirm SSM remains Online and `AmazonSSMManagedInstanceCore` remains attached.
- Before first production deployment, verify the newest DLM snapshot is Completed and correctly tagged.
- Keep deployment manual, require Firebase prerequisite confirmation, and use the `production` environment approval gate.
- Preserve remote preflight, JAR/frontend backup, rollback, backend health, and nginx checks.
- Do not merge or dispatch a production deployment until the SSM workflow has been added and reviewed, the AWS prerequisites are complete, and CI passes.
