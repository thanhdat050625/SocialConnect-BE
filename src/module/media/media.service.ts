import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Cron, CronExpression } from '@nestjs/schedule';
import { v2 as cloudinary } from 'cloudinary';
import { Repository } from 'typeorm';
import { ENV_VARS } from '../../constants/env.constants';
import { ApiResponse } from '../../core/dto/api-response.dto';
import { MediaObjectEntity } from '../../core/entities/media-object.entity';
import { CustomException } from '../../core/exceptions/custom.exception';
import { MediaRequestDto } from './dto/media.dto';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly configService: ConfigService,
    @InjectRepository(MediaObjectEntity)
    private readonly mediaRepository: Repository<MediaObjectEntity>,
  ) {
    cloudinary.config({
      cloud_name: this.configService.get<string>(
        ENV_VARS.CLOUDINARY_CLOUD_NAME,
      ) as string,
      api_key: this.configService.get<string>(
        ENV_VARS.CLOUDINARY_API_KEY,
      ) as string,
      api_secret: this.configService.get<string>(
        ENV_VARS.CLOUDINARY_API_SECRET,
      ) as string,
    });
  }

  getUploadSignature() {
    const timestamp = Math.round(Date.now() / 1000);
    const folderName = this.configService.get<string>(
      ENV_VARS.CLOUDINARY_FOLDER,
    ) as string;
    const tags = 'tmp';
    const signature = cloudinary.utils.api_sign_request(
      { timestamp, folder: folderName, tags },
      this.configService.get<string>(ENV_VARS.CLOUDINARY_API_SECRET) as string,
    );

    return {
      signature,
      timestamp,
      folder: folderName,
      api_key: this.configService.get<string>(ENV_VARS.CLOUDINARY_API_KEY),
      cloud_name: this.configService.get<string>(
        ENV_VARS.CLOUDINARY_CLOUD_NAME,
      ),
      tags,
    };
  }

  async saveMedia(dto: MediaRequestDto): Promise<ApiResponse<{ id: string }>> {
    try {
      const secureUrl = dto.secure_url ?? dto.url;
      if (!secureUrl) {
        throw new CustomException(
          HttpStatus.BAD_REQUEST,
          'MEDIA_URL_REQUIRED',
          'Media URL is required',
        );
      }

      const finalResourceType =
        dto.resource_type === 'image'
          ? 'image'
          : dto.resource_type === 'video'
            ? dto.is_audio
              ? 'audio'
              : 'video'
            : 'image';

      const newMedia = this.mediaRepository.create({
        publicId: dto.public_id,
        secureUrl,
        resourceType: finalResourceType,
        format: dto.format || undefined,
        width: dto.width || 0,
        height: dto.height || 0,
        bytes: dto.bytes || 0,
        duration: dto.duration || undefined,
        isAudio: dto.is_audio || false,
      });
      await this.mediaRepository.save(newMedia);

      cloudinary.uploader
        .remove_tag('tmp', [dto.public_id], {
          resource_type: dto.resource_type,
        })
        .catch((err) => {
          const detail =
            err instanceof Error ? err.message : JSON.stringify(err);
          this.logger.warn(
            `Cannot remove tmp tag for ${dto.public_id}: ${detail}`,
          );
        });

      return new ApiResponse(true, 'Media metadata saved', {
        id: newMedia.publicId,
      });
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'SAVE_MEDIA_FAILED',
        'Failed to save media metadata',
      );
    }
  }

  async cleanupTemporaryMedia(): Promise<{
    images: Record<string, string>;
    videos: Record<string, string>;
    raws: Record<string, string>;
  }> {
    try {
      const [imageResult, videoResult, rawResult] = await Promise.all([
        cloudinary.api.delete_resources_by_tag('tmp', {
          resource_type: 'image',
        }),
        cloudinary.api.delete_resources_by_tag('tmp', {
          resource_type: 'video',
        }),
        cloudinary.api.delete_resources_by_tag('tmp', { resource_type: 'raw' }),
      ]);

      return {
        images: imageResult.deleted,
        videos: videoResult.deleted,
        raws: rawResult.deleted,
      };
    } catch (error) {
      this.rethrowOrWrap(
        error,
        'CLEANUP_FAILED',
        'Failed to cleanup temporary media',
      );
    }
  }

  @Cron(CronExpression.EVERY_3_HOURS)
  async handleCronCleanup() {
    this.logger.log(
      '[CRON] Triggering cleanup for temporary Cloudinary assets',
    );
    await this.cleanupTemporaryMedia();
  }

  private rethrowOrWrap(error: unknown, code: string, message: string): never {
    if (error instanceof CustomException) {
      throw error;
    }

    const stack = error instanceof Error ? error.stack : String(error);
    this.logger.error(code, stack);
    throw new CustomException(HttpStatus.INTERNAL_SERVER_ERROR, code, message);
  }
}
