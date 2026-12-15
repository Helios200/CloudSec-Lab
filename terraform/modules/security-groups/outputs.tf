# Preserve the original ordering: finish the rules before compute uses the IDs.
output "alb_security_group_id" {
  value = aws_security_group.alb.id
  depends_on = [
    aws_vpc_security_group_ingress_rule.alb_http,
    aws_vpc_security_group_egress_rule.alb_to_app,
  ]
}

output "app_security_group_id" {
  value = aws_security_group.app.id
  depends_on = [
    aws_vpc_security_group_ingress_rule.app_from_alb,
    aws_vpc_security_group_egress_rule.app_https,
  ]
}

