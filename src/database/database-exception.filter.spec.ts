import { ArgumentsHost } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { DatabaseExceptionFilter } from './database-exception.filter';

describe('DatabaseExceptionFilter', () => {
  const host = {} as ArgumentsHost;
  const dbError = (code: string) =>
    new QueryFailedError('', [], Object.assign(new Error(), { code }));
  let base: jest.SpyInstance;

  beforeEach(() => {
    base = jest
      .spyOn(BaseExceptionFilter.prototype, 'catch')
      .mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['23505', 409],
    ['23503', 404],
  ])('turns database error %s into a %i', (code, status) => {
    new DatabaseExceptionFilter().catch(dbError(code), host);
    expect(base).toHaveBeenCalledWith(
      expect.objectContaining({ status }),
      host,
    );
  });

  it('leaves other database errors as they are', () => {
    const error = dbError('42P01');
    new DatabaseExceptionFilter().catch(error, host);
    expect(base).toHaveBeenCalledWith(error, host);
  });
});
