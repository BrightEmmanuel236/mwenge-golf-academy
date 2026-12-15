import Link from "@/components/app-link";
import { FormSummary } from "@/components/forms/form-summary";
import { Honeypot } from "@/components/forms/honeypot";
import { PreviewNotice } from "@/components/forms/preview-notice";
import { SubmissionReceived, SubmitError } from "@/components/forms/submission-received";
import { useForm } from "@/components/forms/use-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Checkbox, Input, Textarea } from "@/components/ui/input";
import { formsConnected } from "@/lib/forms";
import { enquirySchema, type AudienceType } from "@/lib/schemas";

export function EnquiryForm({
  audience,
  programSlug,
  programTitle,
}: {
  audience: AudienceType;
  programSlug?: string;
  programTitle?: string;
}) {
  const form = useForm({
    schema: enquirySchema,
    kind: "enquiry",
    build: ({ text, flag }) => {
      const base = {
        audience,
        programSlug,
        name: text("name"),
        email: text("email"),
        phone: text("phone"),
        preferredStart: text("preferredStart") || undefined,
        message: text("message"),
        website: text("website"),
      };
      if (audience === "corporate") return { ...base, organization: text("organization") };
      if (audience === "junior") {
        const age = text("childAge").trim();
        return {
          ...base,
          guardianRelationship: text("guardianRelationship"),
          childFirstName: text("childFirstName"),
          childAge: age === "" ? undefined : Number(age),
          guardianDeclaration: flag("guardianDeclaration"),
        };
      }
      return base;
    },
  });

  if (form.reference) {
    return (
      <SubmissionReceived
        reference={form.reference}
        title="Thank you, we have received your enquiry"
      />
    );
  }

  if (form.submitted) {
    return (
      <PreviewNotice>
        This enquiry form is not connected yet, so your details were not sent or saved. It will be
        switched on before the website launches.
      </PreviewNotice>
    );
  }

  const err = (key: string) => form.errors[key];

  return (
    <form
      onSubmit={form.onSubmit}
      noValidate
      className="flex flex-col gap-6"
      aria-label={`Enquiry${programTitle ? ` about ${programTitle}` : ""}`}
    >
      <FormSummary errors={form.errors} prefix="enq" summaryRef={form.summaryRef} />

      {audience === "junior" ? (
        <Alert tone="info" title="Junior enquiries are made by a parent or guardian">
          Please enter your own contact details. We only ask for the child&rsquo;s first name and
          age.
        </Alert>
      ) : null}

      <div className="grid gap-6 md:grid-cols-2">
        <Field
          id="enq-name"
          label={audience === "junior" ? "Your full name" : "Full name"}
          error={err("name")}
          required
        >
          {(a11y) => (
            <Input {...a11y} name="name" autoComplete="name" onChange={form.bind("name")} />
          )}
        </Field>
        <Field id="enq-email" label="Email address" error={err("email")} required>
          {(a11y) => (
            <Input
              {...a11y}
              name="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              onChange={form.bind("email")}
            />
          )}
        </Field>
        <Field
          id="enq-phone"
          label="Phone number"
          hint="Include your country code if outside Uganda."
          error={err("phone")}
          required
        >
          {(a11y) => (
            <Input
              {...a11y}
              name="phone"
              type="tel"
              autoComplete="tel"
              onChange={form.bind("phone")}
            />
          )}
        </Field>
        <Field
          id="enq-preferredStart"
          label="Preferred start"
          hint="For example, a month or a weekday."
          error={err("preferredStart")}
        >
          {(a11y) => (
            <Input {...a11y} name="preferredStart" onChange={form.bind("preferredStart")} />
          )}
        </Field>

        {audience === "corporate" ? (
          <Field
            id="enq-organization"
            label="Organization"
            error={err("organization")}
            required
            className="md:col-span-2"
          >
            {(a11y) => (
              <Input
                {...a11y}
                name="organization"
                autoComplete="organization"
                onChange={form.bind("organization")}
              />
            )}
          </Field>
        ) : null}

        {audience === "junior" ? (
          <>
            <Field
              id="enq-guardianRelationship"
              label="Your relationship to the child"
              error={err("guardianRelationship")}
              required
            >
              {(a11y) => (
                <Input
                  {...a11y}
                  name="guardianRelationship"
                  onChange={form.bind("guardianRelationship")}
                />
              )}
            </Field>
            <Field
              id="enq-childFirstName"
              label="Child's first name"
              error={err("childFirstName")}
              required
            >
              {(a11y) => (
                <Input {...a11y} name="childFirstName" onChange={form.bind("childFirstName")} />
              )}
            </Field>
            <Field
              id="enq-childAge"
              label="Child's age"
              hint="Junior programs are for ages 4 to 17."
              error={err("childAge")}
              required
            >
              {(a11y) => (
                <Input
                  {...a11y}
                  name="childAge"
                  type="number"
                  inputMode="numeric"
                  min={4}
                  max={17}
                  onChange={form.bind("childAge")}
                />
              )}
            </Field>
          </>
        ) : null}

        <Field
          id="enq-message"
          label="Message"
          error={err("message")}
          required
          className="md:col-span-2"
        >
          {(a11y) => <Textarea {...a11y} name="message" onChange={form.bind("message")} />}
        </Field>
      </div>

      {audience === "junior" ? (
        <div className="flex flex-col gap-2">
          <label
            htmlFor="enq-guardianDeclaration"
            className="flex items-start gap-3 text-[0.9375rem]"
          >
            <Checkbox
              id="enq-guardianDeclaration"
              name="guardianDeclaration"
              aria-invalid={err("guardianDeclaration") ? true : undefined}
              aria-describedby={
                err("guardianDeclaration") ? "enq-guardianDeclaration-error" : undefined
              }
              onChange={form.bind("guardianDeclaration")}
            />
            <span>
              I am the child&rsquo;s parent or legal guardian and I am submitting this enquiry on
              their behalf.
            </span>
          </label>
          {err("guardianDeclaration") ? (
            <p id="enq-guardianDeclaration-error" className="text-danger text-sm font-medium">
              {err("guardianDeclaration")}
            </p>
          ) : null}
        </div>
      ) : null}

      <Honeypot onChange={form.bind("website")} />

      {form.submitError ? <SubmitError message={form.submitError} /> : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" disabled={form.sending} aria-busy={form.sending}>
          {form.sending ? "Sending…" : "Send enquiry"}
        </Button>
        <p className="text-slate text-sm">
          {formsConnected ? "" : "Preview only: enquiries are not sent or saved. "}Read our{" "}
          <Link
            href="/legal/privacy"
            className="text-canopy hover:text-fairway focus-visible:ring-canopy focus-visible:ring-offset-ivory rounded-sm underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            privacy notice
          </Link>
          .
        </p>
        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {form.sending ? "Sending your enquiry…" : ""}
        </p>
      </div>
    </form>
  );
}
