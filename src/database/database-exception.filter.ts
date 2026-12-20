import {
  ArgumentsHost,
  Catch,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';

@Catch(QueryFailedError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    super.catch(this.toHttpError(error), host);
  }

  private toHttpError(error: QueryFailedError) {
    switch ((error.driverError as { code?: string })?.code) {
      case '23505': // unique_violation
        return new ConflictException(
          'A record with these details already exists.',
        );
      case '23503': // foreign_key_violation
        return new NotFoundException('A linked record was not found.');
      default:
        return error;
    }
  }
}
