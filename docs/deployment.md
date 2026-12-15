# Deployment Guide

## Prerequisites

Git, Python 3.13, Docker, Terraform 1.8+, AWS CLI, Checkov, Trivy, and Gitleaks.
Use an authorized sandbox account and verify the AWS identity yourself before any
deployment. This repository never runs AWS commands automatically.

## Local checks

```powershell
python -m pip install -r app\requirements-dev.txt
python -m pytest -q app
.\security\scripts\security-check.ps1
```

On Linux/macOS run `./security/scripts/security-check.sh`. Build the image with
`docker build -t cloudsec-lab:local app`.

## Terraform

Copy `terraform.tfvars.example` to an ignored `terraform.tfvars`, review every
toggle, then run `terraform init -backend=false`, `terraform validate`, and
`terraform plan -out=cloudsec.tfplan` from `terraform/`. Deployment is a manual,
authorized action: `terraform apply cloudsec.tfplan`. Cleanup is `terraform
destroy`; review its plan before confirming.

With NAT disabled, private instances cannot reach public package registries or
public SSM endpoints. Keep compute disabled, enable the billable NAT Gateway, or
add SSM, EC2 Messages, SSM Messages, S3, and image-registry VPC endpoints.

### Existing security groups

The ALB and application security groups retain their original Terraform
addresses. Four standalone rules replace their inline definitions so both
groups can exist before referencing one another. New environments need no
migration. For an existing environment, back up the state and match each rule
to its AWS security group rule ID (`sgr-…`). Import the existing rules into
these addresses before planning changes. This avoids duplicate rule creation.

| Terraform address | TCP policy |
| --- | --- |
| `module.security_groups.aws_vpc_security_group_ingress_rule.alb_http` | IPv4 internet to ALB on 80 |
| `module.security_groups.aws_vpc_security_group_egress_rule.alb_to_app` | ALB to application group on 8000 |
| `module.security_groups.aws_vpc_security_group_ingress_rule.app_from_alb` | Application group from ALB on 8000 |
| `module.security_groups.aws_vpc_security_group_egress_rule.app_https` | Application group to IPv4 internet on 443 |

Use `terraform import <address> <rule-id>` from the correct workspace with
the environment's normal inputs. Never mix inline and standalone rules in
the same group. Check the plan for unexpected replacement or traffic changes
before proceeding. Provider default tags can appear on the imported rules.
Review any additional rules separately because standalone resources manage
only the rules tracked in state.

### Bootstrap dependencies

The application image and local explorer use `app/requirements.txt`. The
optional EC2 bootstrap in `terraform/modules/compute/main.tf` has separate pins
and still uses Python 3.13.7 and FastAPI 0.116.1. The application image scan
and dependency audit do not cover that script. Review and update its
dependencies before enabling compute. A bootstrap edit can replace existing
instances on a future apply because
`user_data_replace_on_change` is enabled.

## State and CI authentication

Local state is ignored. Production should use a dedicated versioned, encrypted
S3 backend with restricted access and native S3 state locking (`use_lockfile =
true` on supported Terraform versions); enable bucket recovery protections.

Set `github_repository` to create a branch-scoped GitHub OIDC trust. The role has
no permissions by default: attach only plan/deploy actions needed by that repo.
CI requests short-lived STS credentials; permanent AWS keys are not recommended.

