import { model } from "@medusajs/framework/utils"

export type B2bCreditHistoryType = {
    id?: string
    company_id: string
    balance: number
    description?: string
    created_at?: string
}

export const B2bCreditHistory = model.define(
    "company_credit_history",
    {
        id: model.id().primaryKey(),
        company_id: model.text(), // Will be a foreign key to the company table
        balance: model.number().default(0), //  Positive balance indicates credit return, negative indicates credit usage
        description: model.text().nullable()
    }
)
