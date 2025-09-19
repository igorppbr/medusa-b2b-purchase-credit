import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { B2B_CREDIT_MODULE } from "../modules/b2b-credit";
import B2bCreditModuleService from "../modules/b2b-credit/service";

export type B2bCreditAuthorizePaymentRequest = {
    customer_id: string
    amount: number
}

export type B2bCreditAuthorizePaymentResponse = {
    result: boolean
    requested_amount: number
    available_balance: number
    company_id?: string
}

/**
 * Step for authorizing a payment using B2B company credit.
 *
 * This step checks if the specified company has enough available credit to authorize a payment
 * for the requested amount. It retrieves the company's available credit balance using the
 * B2B credit module service and determines if the payment can proceed.
 *
 * @step b2b-credit-authorize-payment-step
 * @param input - The payment authorization request containing the company ID and the requested amount.
 * @param input.company_id - The unique identifier of the company requesting authorization.
 * @param input.amount - The amount to be authorized against the company's available credit.
 * @param context.container - The dependency injection container used to resolve services.
 * @returns A StepResponse containing the authorization status, the requested amount, and the available balance.
 * @throws Will return a failed status if an error occurs while retrieving the available credit.
 */
const authorizePaymentStep = createStep(
  "b2b-credit-authorize-payment-step",
  async (
    input: B2bCreditAuthorizePaymentRequest,
    { container }
  ): Promise<StepResponse<B2bCreditAuthorizePaymentResponse>> => {
    try {
        const b2bCreditService: B2bCreditModuleService = container.resolve(B2B_CREDIT_MODULE);

        const companyId: string | null = await b2bCreditService.getCustomerCompanyId(input.customer_id);
        if (!companyId) {
            return new StepResponse({
                result: false,
                requested_amount: input.amount,
                available_balance: 0
            });
        }

        const availableBalance: number = await b2bCreditService.getAvailableCompanyCredit(companyId);
        const canProceed = availableBalance >= input.amount;

        return new StepResponse({
            result: canProceed,
            requested_amount: input.amount,
            available_balance: availableBalance,
            company_id: companyId
        });
    } catch (error) {
      console.error("Error authorizing B2B credit payment:", error);
      return new StepResponse({
        result: false,
        requested_amount: input.amount,
        available_balance: 0
      });
    }
  }
);

/**
 * Workflow for authorizing a payment using B2B company credit.
 *
 * This workflow checks if a company has sufficient available credit to authorize a payment
 * for a specified amount. It uses the B2B credit module service to fetch the company's
 * available credit balance and determines if the requested payment can proceed.
 *
 * @workflow b2b-credit-authorize-payment
 * @param input - The payment authorization request containing the company ID and the requested amount.
 * @returns A workflow response containing the authorization status, the requested amount, and the available balance.
 *
 * @example
 * const response = await getCredentialsWorkflow({ company_id: "company_123", amount: 500 });
 * // response: { status: true, requested_amount: 500, available_balance: 1000 }
 */
const authorizePaymentWorkflow = createWorkflow(
  "b2b-credit-authorize-payment",
  (input: B2bCreditAuthorizePaymentRequest): WorkflowResponse<B2bCreditAuthorizePaymentResponse> => {
    const authorizeResponse = authorizePaymentStep(input);
    return new WorkflowResponse(authorizeResponse);
  }
);

export default authorizePaymentWorkflow;
