import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  NotFoundException,
} from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let response: { status: jest.Mock; json: jest.Mock };
  let host: ArgumentsHost;
  let warnSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  const request = {
    method: 'POST',
    url: '/test-path',
  };

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    host = {
      switchToHttp: jest.fn().mockReturnValue({
        getResponse: jest.fn().mockReturnValue(response),
        getRequest: jest.fn().mockReturnValue(request),
      }),
    } as unknown as ArgumentsHost;
    warnSpy = jest.spyOn(console, 'warn').mockImplementation();
    errorSpy = jest.spyOn(console, 'error').mockImplementation();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(filter).toBeDefined();
  });

  it('preserves a standard formatted HttpException response', () => {
    const body = {
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'No access',
      },
    };

    filter.catch(new ForbiddenException(body), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
    expect(response.json).toHaveBeenCalledWith(body);
    expect(warnSpy).toHaveBeenCalledWith(
      '[403] POST /test-path - No access',
    );
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('maps string HttpException responses to status-based error codes', () => {
    filter.catch(new HttpException('Unit not found', HttpStatus.NOT_FOUND), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Unit not found',
      },
    });
    expect(warnSpy).toHaveBeenCalledWith(
      '[404] POST /test-path - Unit not found',
    );
  });

  it('maps HttpException object message strings to validation errors', () => {
    filter.catch(new BadRequestException({ message: 'email must be an email' }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'email must be an email',
      },
    });
  });

  it('maps HttpException object message arrays to validation details', () => {
    const messages = ['email must be an email', 'password is too short'];

    filter.catch(new BadRequestException({ message: messages }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data',
        details: messages,
      },
    });
  });

  it('keeps ValidationError arrays in validation details', () => {
    const validationErrors: ValidationError[] = [
      {
        property: 'email',
        constraints: {
          isEmail: 'email must be an email',
        },
      },
      {
        property: 'password',
        constraints: {
          minLength: 'password must be longer than or equal to 8 characters',
        },
      },
    ];

    filter.catch(new BadRequestException({ message: validationErrors }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data',
        details: validationErrors,
      },
    });
  });

  it('uses first validation message when message array has one item', () => {
    filter.catch(new BadRequestException({ message: ['name should not be empty'] }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'name should not be empty',
      },
    });
  });

  it('uses Invalid data when object message is empty', () => {
    filter.catch(new BadRequestException({ message: undefined }), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid data',
      },
    });
  });

  it('preserves HttpException object responses that do not match known shapes', () => {
    const exception = new HttpException(
      { reason: 'rate limited' },
      HttpStatus.TOO_MANY_REQUESTS,
    );

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.TOO_MANY_REQUESTS);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Đã xảy ra lỗi không xác định',
      },
    });
  });

  it('maps standard Error instances to generic internal server errors', () => {
    const exception = new Error('database password leaked in error');

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An error occurred. Please try again later.',
      },
    });
    expect(errorSpy).toHaveBeenCalledWith('Error [5xx]:', {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      path: request.url,
      method: request.method,
      error: exception,
    });
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('maps generic object exceptions to default internal server errors', () => {
    const exception = { code: 'UNKNOWN', message: 'raw object failure' };

    filter.catch(exception, host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Đã xảy ra lỗi không xác định',
      },
    });
    expect(errorSpy).toHaveBeenCalledWith('Error [5xx]:', {
      status: HttpStatus.INTERNAL_SERVER_ERROR,
      path: request.url,
      method: request.method,
      error: exception,
    });
  });

  it('maps unknown status codes to INTERNAL_SERVER_ERROR code for string responses', () => {
    filter.catch(new HttpException('Teapot', 418), host);

    expect(response.status).toHaveBeenCalledWith(418);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Teapot',
      },
    });
  });

  it('does not log in production', () => {
    const originalNodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    filter.catch(new HttpException('Duplicate', HttpStatus.CONFLICT), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(response.json).toHaveBeenCalledWith({
      success: false,
      error: {
        code: 'CONFLICT',
        message: 'Duplicate',
      },
    });
    expect(warnSpy).not.toHaveBeenCalled();
    expect(errorSpy).not.toHaveBeenCalled();

    process.env.NODE_ENV = originalNodeEnv;
  });
});
