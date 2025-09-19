import { Module } from "@medusajs/framework/utils"
import B2bCreditService from "./service"

export const B2B_CREDIT_MODULE = "company_credit"

export default Module(B2B_CREDIT_MODULE, {
  service: B2bCreditService,
})
