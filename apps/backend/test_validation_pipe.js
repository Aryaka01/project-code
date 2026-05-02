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
require("reflect-metadata");
const common_1 = require("@nestjs/common");
const class_validator_1 = require("class-validator");
const class_transformer_1 = require("class-transformer");
class TestDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)(),
    __metadata("design:type", Number)
], TestDto.prototype, "tenant_id", void 0);
async function run() {
    const pipe = new common_1.ValidationPipe({ transform: true, whitelist: true });
    try {
        const result = await pipe.transform({ tenant_id: 6 }, { type: 'body', metatype: TestDto });
        console.log("Success with number 6:", result);
    }
    catch (e) {
        console.error("Failed with number 6:", e.response?.message || e.message);
    }
    try {
        const result = await pipe.transform({ tenant_id: "6" }, { type: 'body', metatype: TestDto });
        console.log("Success with string '6':", result);
    }
    catch (e) {
        console.error("Failed with string '6':", e.response?.message || e.message);
    }
    try {
        const result = await pipe.transform({ tenant_id: null }, { type: 'body', metatype: TestDto });
        console.log("Success with null:", result);
    }
    catch (e) {
        console.error("Failed with null:", e.response?.message || e.message);
    }
    try {
        const result = await pipe.transform({}, { type: 'body', metatype: TestDto });
        console.log("Success with undefined:", result);
    }
    catch (e) {
        console.error("Failed with undefined:", e.response?.message || e.message);
    }
}
run();
//# sourceMappingURL=test_validation_pipe.js.map