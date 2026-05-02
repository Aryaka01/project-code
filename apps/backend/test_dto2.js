"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CreateMasterDefinitionDto = void 0;
require("reflect-metadata");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
const toInt = ({ value }) => {
    return value === null || value === undefined ? undefined : Number(value);
};
class CreateMasterDefinitionDto {
}
exports.CreateMasterDefinitionDto = CreateMasterDefinitionDto;
__decorate([
    (0, class_transformer_1.Transform)(toInt),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], CreateMasterDefinitionDto.prototype, "tenant_id", void 0);
const payload = {
    tenant_id: "undefined",
};
const instance = (0, class_transformer_1.plainToInstance)(CreateMasterDefinitionDto, payload);
const errors = (0, class_validator_1.validateSync)(instance);
console.log(JSON.stringify(errors, null, 2));
//# sourceMappingURL=test_dto2.js.map