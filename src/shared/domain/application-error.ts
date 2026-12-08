export class ApplicationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly errorCode: string,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
export class ResourceNotFoundError extends ApplicationError {
  constructor(resource: string) {
    super(resource + ' não encontrado.', 404, 'RESOURCE_NOT_FOUND');
  }
}
export class ResourceConflictError extends ApplicationError {
  constructor(message: string) {
    super(message, 409, 'RESOURCE_CONFLICT');
  }
}
export class BusinessRuleError extends ApplicationError {
  constructor(message: string) {
    super(message, 422, 'BUSINESS_RULE_VIOLATION');
  }
}
