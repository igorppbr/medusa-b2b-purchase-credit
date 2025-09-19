import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { B2B_CREDIT_MODULE } from "../modules/b2b-credit";
import B2bCreditModuleService from "../modules/b2b-credit/service";

export type B2bCreditCanProceedRequest = {
    customer_id: string
    amount?: number
}

export type B2bCreditCanProceedResponse = {
    result: boolean
    available_balance: number
    company_id?: string
}

/**
 * Step to check if a customer can proceed with a B2B credit purchase.
 * 
 * @param input - The request containing customer ID and optional amount.
 * @param context - The workflow context, including dependency injection container.
 * @returns A StepResponse containing the result, available balance, and company ID if applicable.
 */
const canProceedStep = createStep(
  "b2b-credit-can-proceed-step",
  async (
    input: B2bCreditCanProceedRequest,
    { container }
  ): Promise<StepResponse<B2bCreditCanProceedResponse>> => {
    try {
        const b2bCreditService: B2bCreditModuleService = container.resolve(B2B_CREDIT_MODULE);

        const companyId: string | null = await b2bCreditService.getCustomerCompanyId(input.customer_id);
        if (!companyId) {
            return new StepResponse({
                result: false,
                available_balance: 0
            });
        }

        const availableBalance: number = await b2bCreditService.getAvailableCompanyCredit(companyId);
        const canProceed = availableBalance >= (input.amount || 0);

        return new StepResponse({
            result: canProceed,
            available_balance: availableBalance,
            company_id: companyId
        });
    } catch (error) {
      console.error("Error checking if b2b credit can proceed:", error);
      return new StepResponse({
        result: false,
        available_balance: 0
      });
    }
  }
);

/**
 * Workflow to determine if a customer can proceed with a B2B credit purchase.
 *
 * This workflow executes the canProceedStep to check if the customer is eligible to proceed
 * with the purchase based on their company's available credit.
 *
 * @param input - The request object containing the customer ID and optional purchase amount.
 * @returns A WorkflowResponse containing the result of the canProceedStep.
 */
const canProceedWorkflow = createWorkflow(
  "b2b-credit-can-proceed",
  (input: B2bCreditCanProceedRequest): WorkflowResponse<B2bCreditCanProceedResponse> => {
    const canProceedResponse = canProceedStep(input);
    return new WorkflowResponse(canProceedResponse);
  }
);

export default canProceedWorkflow;
