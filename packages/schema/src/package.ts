import { z } from "zod";
import { PackageTopic } from "./topic.js";

export const PACKAGE_SCHEMA = "rsp.package";
export const CURRENT_PACKAGE_VERSION = 1;

export const Generator = z.object({
  tool: z.string().min(1),
  promptId: z.string().optional(),
  sources: z.array(z.string()).default([]),
});

export const StudyPackageV1 = z.object({
  schema: z.literal(PACKAGE_SCHEMA),
  schemaVersion: z.literal(1),
  generatedAt: z.string().datetime({ offset: true }).optional(),
  generator: Generator.optional(),
  topics: z.array(PackageTopic).min(1, "Balíček musí obsahovat alespoň jedno téma"),
});

export type StudyPackage = z.infer<typeof StudyPackageV1>;
