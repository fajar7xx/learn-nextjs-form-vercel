"use server";

import * as z from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import postgres from "postgres";
import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { User } from "./definitions";

const sql = postgres(process.env.POSTGRES_FSS_POSTGRES_URL!, {
  ssl: process.env.NODE_ENV === "production" ? "require" : false,
});

export type State = {
  errors?: {
    customerId?: string[];
    amount?: string[];
    status?: string[];
  };
  message?: string | null;
};

const InvoiceFormSchema = z.object({
  id: z.string(),
  customerId: z.string({ invalid_type_error: "Customer ID is required" }),
  amount: z.coerce
    .number()
    .gt(0, { message: "Please enter an amount greater than 0" }),
  status: z.enum(["pending", "paid"], {
    invalid_type_error: "Status is required",
  }),
  date: z.string(),
});

const CreateInvoice = InvoiceFormSchema.omit({ id: true, date: true });
const UpdateInvoice = InvoiceFormSchema.omit({ id: true, date: true });

export const createInvoice = async (
  prevState: State,
  formData: FormData,
): Promise<State> => {
  const valiadatedFields = CreateInvoice.safeParse({
    customerId: formData.get("customerId"),
    amount: formData.get("amount"),
    status: formData.get("status"),
  });

  if (!valiadatedFields.success) {
    return {
      errors: valiadatedFields.error.flatten().fieldErrors,
      message: "Missing required fields, please fill in all fields",
    };
  }

  const { customerId, amount, status } = valiadatedFields.data;
  const amountInCents = amount * 100;
  const now = new Date().toISOString().split("T")[0];

  console.log({ customerId, amountInCents, status });

  try {
    await sql`INSERT INTO invoices (customer_id, amount, status, date)
    VALUES (${customerId}, ${amountInCents}, ${status}, ${now})`;
  } catch (error) {
    console.error(error);
    return {
      message: `Data insertion failed: ${error}`,
    };
  }

  revalidatePath("/dashboard/invoices");
  redirect("/dashboard/invoices");
};

export const updateInvoice = async (
  id: string,
  prevState: State,
  formData: FormData,
): Promise<State> => {
  const validatedFields = UpdateInvoice.safeParse({
    customerId: formData.get("customerId"),
    amount: formData.get("amount"),
    status: formData.get("status"),
  });

  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "Invalid input. Please check your data.",
    };
  }

  const { customerId, amount, status } = validatedFields.data;
  const amountInCents = amount * 100;

  try {
    await sql`
      UPDATE invoices
      SET customer_id = ${customerId}, amount = ${amountInCents}, status = ${status}
      WHERE id = ${id}
      `;
  } catch (error) {
    console.error(error);
    return {
      message: `Data update failed: ${error}`,
    };
  }

  revalidatePath("/dashboard/invoices");
  redirect("/dashboard/invoices");
};

export const deleteInvoice = async (id: string): Promise<void> => {
  await sql`DELETE FROM invoices WHERE id = ${id}`;
  revalidatePath("/dashboard/invoices");
};

export const authenticate = async (
  prevState: string | undefined,
  formData: FormData,
) => {
  try {
    await signIn("credentials", formData);
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "Invalid credentials";
        default:
          return "An error occurred during authentication";
      }
    }
    throw error;
  }
};
