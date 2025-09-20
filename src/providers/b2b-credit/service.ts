import {
    AuthorizePaymentInput,
    AuthorizePaymentOutput,
    CancelPaymentInput,
    CancelPaymentOutput,
    CapturePaymentInput,
    CapturePaymentOutput,
    DeletePaymentInput,
    DeletePaymentOutput,
    GetPaymentStatusInput,
    GetPaymentStatusOutput,
    InitiatePaymentInput,
    InitiatePaymentOutput,
    ProviderWebhookPayload,
    RefundPaymentInput,
    RefundPaymentOutput,
    RetrievePaymentInput,
    RetrievePaymentOutput,
    UpdatePaymentInput,
    UpdatePaymentOutput,
    WebhookActionResult
} from "@medusajs/framework/types"
import {
    AbstractPaymentProvider
} from "@medusajs/framework/utils"
import { Logger } from "@medusajs/framework/types";
import authorizePaymentWorkflow from "../../workflows/authorize-payment";
import canProceedWorkflow from "../../workflows/can-proceed";
import capturePaymentWorkflow from "../../workflows/capture-payment";
import getOrderStatusWorkflow from "../../workflows/get-order-status";
import refundPaymentWorkflow from "../../workflows/refund-payment";

type InjectedDependencies = {
  logger: Logger
}

type Options = {
    debug: boolean
}

/**
 * Service for handling B2B credit payments as a custom payment provider.
 * 
 * This service implements the necessary methods to integrate B2B credit as a payment method
 * within the Medusa framework. It manages the payment lifecycle, including initiation,
 * authorization, capture, cancellation, and retrieval of payment status.
 * 
 * The provider ensures that a customer is associated with a company and has sufficient credit
 * before allowing payment authorization or capture. Payment IDs are generated with a timestamp
 * and company identifier for traceability.
 * 
 * Methods that are not applicable to B2B credit (such as webhooks, refunds, or updates) will
 * throw errors or return empty objects as appropriate.
 * 
 * @extends AbstractPaymentProvider
 * 
 * @example
 * // Usage in Medusa payment flow
 * const paymentProvider = new B2bCreditProviderService(container, options);
 * const payment = await paymentProvider.initiatePayment({ ... });
 * const authorization = await paymentProvider.authorizePayment({ ... });
 * 
 * @remarks
 * - Customers must be logged in and assigned to a company to use B2B credits.
 * - Credit availability is checked before authorizing or capturing payments.
 * - Not all payment lifecycle methods are implemented for B2B credits.
 */
class B2bCreditProviderService extends AbstractPaymentProvider
{
    static identifier = "b2b-credit"

    protected logger_: Logger
    protected options_: Options

    /**
     * Constructor
     * @param container 
     * @param options 
     */
    public constructor(
        container: InjectedDependencies,
        options: Options
    ) {
        super(container, options)

        this.logger_ = container.logger
        this.options_ = options
    }

    /**
    * Initiates a B2B credit payment for a customer.
    * 
    * This method checks if the customer is logged in and associated with a company,
    * and verifies if the company has sufficient credit to proceed with the payment.
    * If the checks pass, it generates a unique payment ID and returns a pending payment status.
    * 
    * @param input - The input required to initiate the payment, including the amount and customer context.
    * @returns A promise that resolves to an object containing the payment ID and status.
    * @throws If the customer is not logged in, not assigned to a company, or if there is insufficient credit.
    */
    async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
        if (this.options_.debug) {
            console.log("Initiating B2B credit payment...");
            console.log(JSON.stringify(input, null, 2));
        }

        const amount = input.amount ? Number(input.amount) : 0;

        if (amount < 0) {
            throw new Error("Invalid amount for a B2B credit transaction. Amount: " + amount);
        }

        const customerId = input.context?.customer?.id;

        if (!customerId) {
            throw new Error("Customer must be logged in to use B2B credits");
        }

        const { result, errors } = await canProceedWorkflow().run({
            input: {
                customer_id: customerId,
                amount: amount,
            },
        });

        if (errors.length > 0) {
            throw new Error("Failed to check if B2B credit payment can proceed: " + errors.join(", "));
        }

        if (!result.result && !result.company_id) {
            throw new Error("Customer is not assigned to any company");
        } else if (!result.result) {
            throw new Error("Insufficient credit");
        }

        // The payment ID format is: b2b-credit-companyId-MMDDYYHHmmss
        const now = new Date();
        const pad = (n: number) => n.toString().padStart(2, "0");
        const timestamp = `${pad(now.getMonth() + 1)}${pad(now.getDate())}${now.getFullYear().toString().slice(-2)}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
        const id = `b2b-credit-${result.company_id}-${timestamp}`;

        const response: InitiatePaymentOutput = {
            id,
            status: "pending",
            data: {
                customer_id: customerId,
                company_id: result.company_id,
                amount: amount,
            }
        };

        if (this.options_.debug) {
            console.log("Initi B2B credit payment response:");
            console.log(JSON.stringify(response, null, 2));
        }

        return response;
    }

    /**
     * Authorizes a B2B credit payment for a customer.
     *
     * This method validates the input amount and customer context, then attempts to authorize
     * the payment using the B2B credit workflow. Throws errors if the amount is invalid,
     * the customer is not logged in, the customer is not assigned to a company, or if there
     * is insufficient credit. On success, returns the requested amount and the available credit balance.
     *
     * @param input - The input object containing payment data and customer context.
     * @returns A promise that resolves to an object containing the requested amount, available credit, and authorization status.
     * @throws {Error} If the amount is invalid, the customer is not logged in, the customer is not assigned to a company, or there is insufficient credit.
     */
    async authorizePayment(
        input: AuthorizePaymentInput
    ): Promise<AuthorizePaymentOutput> {
        if (this.options_.debug) {
            console.log("Authorizing B2B credit payment...");
            console.log(JSON.stringify(input, null, 2));
        }

        const paymentSessionId: string | undefined = input.context?.idempotency_key;
        if (!paymentSessionId) {
            throw new Error("Payment session ID (idempotency_key) is required to authorize B2B credit payment");
        }

        const amount = input.data?.amount ? Number(input.data.amount) : 0;

        if (amount <= 0) {
            throw new Error("Invalid amount for a B2B credit transaction. Amount: " + amount);
        }

        const customerId = input.data?.customer_id as string | undefined;

        if (!customerId) {
            throw new Error("Customer must be logged in to use B2B credits");
        }

        const { result, errors } = await authorizePaymentWorkflow().run({
            input: {
                customer_id: customerId,
                amount: amount,
            },
        });

        if (errors.length > 0) {
            throw new Error("Failed to authorize B2B credit payment: " + errors.join(", "));
        }

        if (!result.result && !result.company_id) {
            throw new Error("Customer is not assigned to any company");
        } else if (!result.result) {
            throw new Error("Insufficient credit");
        }

        const response: AuthorizePaymentOutput = {
            data: {
                amount_requested: amount,
                credit_available: result.available_balance,
                payment_session_id: paymentSessionId,
            },
            status: "authorized",
        };

        if (this.options_.debug) {
            console.log("Authorize B2B credit payment response:");
            console.log(JSON.stringify(response, null, 2));
        }

        return response;
    }

    /**
     * Deletes a B2B credit payment.
     * @param _input - The input object containing payment data.
     * @returns An object indicating the result of the deletion.
     */
    async deletePayment(_input: DeletePaymentInput): Promise<DeletePaymentOutput> {
        if (this.options_.debug) {
            console.log("Deleting B2B credit payment...");
            console.log(JSON.stringify(_input, null, 2));
        }

        // Nothing to implement here
        return {}
    }

    /**
     * Retrieves a B2B credit payment.
     * @param _input - The input object containing payment data.
     * @returns An object containing the payment details.
     */
    async retrievePayment(_input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
        if (this.options_.debug) {
            console.log("Retrieving B2B credit payment...");
            console.log(JSON.stringify(_input, null, 2));
        }

        // Nothing to implement here
        return {}
    }

    /**
     * Updates a B2B credit payment.
     * @param _input - The input object containing payment data.
     * @returns An object indicating the result of the update.
     */
    async updatePayment(_input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
        if (this.options_.debug) {
            console.log("Updating B2B credit payment...");
            console.log(JSON.stringify(_input, null, 2));
        }

        throw new Error("You can't update payments for B2B credits.")
    }

    /**
     * Gets the webhook action and data for a B2B credit payment.
     * @param _data - The webhook payload data.
     * @returns The action and data for the webhook.
     */
    async getWebhookActionAndData(_data: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
        if (this.options_.debug) {
            console.log("Getting webhook action and data for B2B credit payment...");
            console.log(JSON.stringify(_data, null, 2));
        }

        throw new Error("B2B credits has no webhook actions.")
    }

    /**
     * Cancels a B2B credit payment.
     * @param _input - The input object containing payment data.
     * @returns An object indicating the result of the cancellation.
     */
    async cancelPayment(_input: CancelPaymentInput): Promise<CancelPaymentOutput> {
        if (this.options_.debug) {
            console.log("Cancelling B2B credit payment...");
            console.log(JSON.stringify(_input, null, 2));
        }

        // Nothing to do as this is triggered when the payment was not captured yet
        return {}
    }

    /**
     * Captures a B2B credit payment.
     * @param input - The input object containing payment data.
     * @returns An object indicating the result of the capture.
     */
    async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
        if (this.options_.debug) {
            console.log("Capturing B2B credit payment...");
            console.log(JSON.stringify(input, null, 2));
        }

        const amount = input.data?.amount_requested ? Number(input.data.amount_requested) : 0;

        if (amount < 0) {
            throw new Error("Invalid amount for a B2B credit transaction. Amount: " + amount);
        }

        const paymentSessionId: string | unknown = input.data?.payment_session_id;

        if (!paymentSessionId || typeof paymentSessionId !== "string") {
            throw new Error("Payment session ID is required for capturing B2B credit payment");
        }

        const { result, errors } = await capturePaymentWorkflow().run({
            input: {
                amount: amount,
                payment_session_id: paymentSessionId
            },
        });

        if (errors.length > 0) {
            throw new Error("Failed to capture B2B credit payment: " + errors.join(", "));
        }

        if (!result.result && !result.company_id) {
            throw new Error("Customer is not assigned to any company");
        } else if (!result.result) {
            throw new Error("Insufficient credit");
        }

        const response: CapturePaymentOutput = {
            data: {
                result: result.result,
                requested_amount: amount,
                available_balance: result.available_balance,
                payment_session_id: paymentSessionId,
            }
        }

        return response;
    }

    /**
     * Gets the status of a B2B credit payment.
     * @param input - The input object containing payment data.
     * @returns An object indicating the result of the status retrieval.
     */
    async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
        if (this.options_.debug) {
            console.log("Getting B2B credit payment status...");
            console.log(JSON.stringify(input, null, 2));
        }

        const paymentSessionId = input.data?.payment_session_id;
        if (!paymentSessionId) {
            throw new Error("Payment session ID is required to get payment status");
        }

        const { result, errors } = await getOrderStatusWorkflow().run({
            input: {
                payment_session_id: paymentSessionId as string,
            },
        });

        if (errors.length > 0) {
            throw new Error("Failed to capture B2B credit payment: " + errors.join(", "));
        }

        return {
            status: result.status
        }
    }

    /**
     * Refunds a B2B credit payment.
     * @param _input - The input object containing payment data.
     * @returns An object indicating the result of the refund.
     */
    async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
        if (this.options_.debug) {
            console.log("Refunding B2B credit payment...");
            console.log(JSON.stringify(input, null, 2));
        }

        const amount = input.data?.amount_requested ? Number(input.data.amount_requested) : 0;
        if (amount < 0) {
            throw new Error("Invalid amount for a B2B credit transaction. Amount: " + amount);
        }

        const paymentSessionId: string | unknown = input.data?.payment_session_id;

        if (!paymentSessionId || typeof paymentSessionId !== "string") {
            throw new Error("Payment session ID is required for capturing B2B credit payment");
        }

        const { result, errors } = await refundPaymentWorkflow().run({
            input: {
                payment_session_id: paymentSessionId as string,
                amount: amount,
            },
        });

        if (errors.length > 0) {
            throw new Error("Failed to capture B2B credit payment: " + errors.join(", "));
        }

        if (!result.result) {
            throw new Error("Failed to refund B2B credit payment");
        }

        const response: RefundPaymentOutput = {
            data: {
                result: result.result,
                refunded_amount: amount,
                order_id: result.order_id,
            }
        }

        return response;
    }
}

export default B2bCreditProviderService
