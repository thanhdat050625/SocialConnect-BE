import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../../core/security/jwt/jwt-auth.guard';
import { SearchRequestDto } from './dto/search.dto';
import { SearchService } from './search.service';

type JwtRequest = Request & { user?: { sub?: string } };

@Controller('search')
@UseGuards(JwtAuthGuard)
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Post()
  async search(@Req() req: JwtRequest, @Body() dto: SearchRequestDto) {
    return this.searchService.search(req.user?.sub ?? '', dto);
  }
}
