import {
  Body,
  Controller,
  Headers,
  Post,
  Req,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { DistributedRateLimitGuard } from "../../../shared/presentation/guards/distributed-rate-limit.guard";
import { RateLimit } from "../../../shared/presentation/decorators/rate-limit.decorator";
import {
  LeadService,
  type CaptureLeadInput,
} from "../application/lead.service";

interface RawBodyRequest {
  rawBody?: Buffer;
}

@Controller("leads")
export class LeadController {
  constructor(private readonly leads: LeadService) {}

  @Post()
  @UseGuards(DistributedRateLimitGuard)
  @RateLimit({ scope: "public-lead-capture", limit: 6, windowMs: 60_000 })
  capture(@Body() body: CaptureLeadInput) {
    return this.leads.capture(body);
  }

  @Post("site")
  async claimSite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.claimSiteSubmission(body);
  }

  @Post("site/recover")
  async recoverSite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.recoverOutbox(Number(body.limit ?? 10));
  }

  @Post("site/heartbeat")
  async heartbeatSite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.heartbeatSiteSubmission(body);
  }

  @Post("site/delivery")
  async deliverySite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.markDelivery(body, body.sent === true);
  }

  @Post("site/complete")
  async completeSite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.finishSiteSubmission(body, true);
  }

  @Post("site/fail")
  async failSite(
    @Req() req: RawBodyRequest,
    @Headers() headers: Record<string, string | undefined>,
    @Body() body: Record<string, unknown>,
  ) {
    await this.assertAuth(req, headers);
    return this.leads.finishSiteSubmission(body, false);
  }

  private secrets(): string[] {
    // Rotation: current + previous secret are both accepted during rollout.
    return [
      process.env.LEAD_WEBHOOK_SECRET || "",
      process.env.LEAD_WEBHOOK_SECRET_PREVIOUS || "",
    ].filter(Boolean);
  }

  private async assertAuth(
    req: RawBodyRequest,
    headers: Record<string, string | undefined>,
  ) {
    const secrets = this.secrets();
    if (secrets.length === 0)
      throw new ServiceUnavailableException(
        "Webhook de leads não configurado.",
      );
    const signature = headers["x-lead-signature"] || "";
    if (signature) {
      const timestamp = headers["x-lead-timestamp"] || "";
      const nonce = headers["x-lead-nonce"] || "";
      const ts = Number(timestamp);
      if (
        !/^\d+$/.test(timestamp) ||
        Math.abs(Date.now() / 1000 - ts) > 300 ||
        !/^[0-9a-f-]{36}$/i.test(nonce) ||
        !req.rawBody
      )
        throw new UnauthorizedException("Assinatura de webhook inválida.");
      const payload =
        timestamp + "." + nonce + "." + req.rawBody.toString("utf8");
      const valid = secrets.some((secret) => {
        const expected =
          "sha256=" +
          createHmac("sha256", secret).update(payload).digest("hex");
        const a = Buffer.from(signature);
        const b = Buffer.from(expected);
        return a.length === b.length && timingSafeEqual(a, b);
      });
      if (!valid)
        throw new UnauthorizedException("Assinatura de webhook inválida.");
      // Replay protection: each nonce is accepted exactly once.
      if (!(await this.leads.registerWebhookNonce(nonce)))
        throw new UnauthorizedException("Assinatura de webhook reutilizada.");
      return;
    }
    if (process.env.LEAD_WEBHOOK_REQUIRE_SIGNATURE === "true")
      throw new UnauthorizedException("Assinatura de webhook obrigatória.");
    const secret = headers["x-lead-secret"] || "";
    const valid = secrets.some((expected) => {
      const a = Buffer.from(secret);
      const b = Buffer.from(expected);
      return a.length === b.length && timingSafeEqual(a, b);
    });
    if (!valid) throw new UnauthorizedException("Segredo de webhook inválido.");
  }
}
