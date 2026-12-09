import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { AdminLocalAccessGuard } from './admin-local-access.guard';
import { AdminSessionService } from './admin-session.service';

@Controller('admin/auth')
@UseGuards(AdminLocalAccessGuard)
export class AdminAuthController {
  constructor(private readonly sessions: AdminSessionService) {}

  @Post('login')
  login(
    @Body() body: { password?: unknown },
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): { authenticated: true } {
    this.sessions.login(body?.password, request, response);
    return { authenticated: true };
  }

  @Post('logout')
  logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): { authenticated: false } {
    this.sessions.logout(request, response);
    return { authenticated: false };
  }

  @Get('session')
  session(@Req() request: Request): { authenticated: boolean } {
    return { authenticated: this.sessions.validateRequest(request) };
  }
}
