import {
  mysqlTable,
  varchar,
  text,
  timestamp,
  int,
  decimal,
  json,
  boolean,
  index,
  unique,
} from "drizzle-orm/mysql-core";

export const dataSourceRegistry = mysqlTable(
  "data_source_registry",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    source: varchar("source", { length: 100 }).notNull(),
    officialUrl: text("official_url").notNull(),
    purpose: text("purpose"),
    access: varchar("access", { length: 100 }),
    integrationMode: varchar("integration_mode", { length: 20 }).notNull().default("mock"),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
  },
  (t) => ({
  config0: unique("data_source_registry_source_unique").on(t.source),
})
);

export const integrationSyncLogs = mysqlTable(
  "integration_sync_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    source: varchar("source", { length: 100 }).notNull(),
    resource: varchar("resource", { length: 255 }),
    status: varchar("status", { length: 20 }).notNull().default("PENDING"),
    recordsFetched: int("records_fetched").default(0),
    recordsUpserted: int("records_upserted").default(0),
    errorMessage: text("error_message"),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    finishedAt: timestamp("finished_at"),
  },
  (t) => ({
  config0: index("sync_logs_source_idx").on(t.source),
  config1: index("sync_logs_status_idx").on(t.status),
})
);

export const mospiWpiRecords = mysqlTable(
  "mospi_wpi_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    year: int("year").notNull(),
    month: int("month").notNull(),
    majorGroup: varchar("major_group", { length: 128 }),
    groupName: varchar("group_name", { length: 128 }),
    subgroup: varchar("subgroup", { length: 128 }),
    item: varchar("item", { length: 128 }),
    value: decimal("value", { precision: 12, scale: 4 }),
    unit: varchar("unit", { length: 50 }),
    source: varchar("source", { length: 100 }).notNull().default("MoSPI WPI API"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => ({
    periodIdx: index("wpi_period_idx").on(t.year, t.month),
    uniqueRecord: unique("wpi_unique_record").on(
      t.year,
      t.month,
      t.majorGroup,
      t.groupName,
      t.subgroup,
      t.item
    ),
  })
);

export const esankhyikiDatasets = mysqlTable(
  "esankhyiki_datasets",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    title: varchar("title", { length: 500 }).notNull(),
    description: text("description"),
    category: varchar("category", { length: 255 }),
    frequency: varchar("frequency", { length: 100 }),
    unit: varchar("unit", { length: 100 }),
    publisher: varchar("publisher", { length: 255 }).default("MoSPI"),
    sourceUrl: text("source_url"),
    apiAvailable: boolean("api_available").notNull().default(false),
    lastSyncedAt: timestamp("last_synced_at"),
  },
  (t) => ({
  config0: index("esankhyiki_datasets_category_idx").on(t.category),
  config1: unique("esankhyiki_datasets_external_id_unique").on(t.externalId),
})
);

export const esankhyikiIndicators = mysqlTable(
  "esankhyiki_indicators",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    datasetId: varchar("dataset_id", { length: 36 }).notNull(),
    indicatorName: varchar("indicator_name", { length: 255 }).notNull(),
    period: varchar("period", { length: 50 }),
    geography: varchar("geography", { length: 100 }),
    value: decimal("value", { precision: 14, scale: 4 }),
    unit: varchar("unit", { length: 50 }),
    metadata: json("metadata"),
    source: varchar("source", { length: 100 }).default("eSankhyiki"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("esankhyiki_indicators_dataset_idx").on(t.datasetId),
})
);

export const unitdataDatasets = mysqlTable(
  "unitdata_datasets",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    externalId: varchar("external_id", { length: 255 }).notNull(),
    name: varchar("name", { length: 500 }).notNull(),
    title: varchar("title", { length: 500 }),
    referenceId: varchar("reference_id", { length: 255 }),
    collection: varchar("collection", { length: 255 }),
    year: varchar("year", { length: 64 }),
    surveyRound: varchar("survey_round", { length: 100 }),
    description: text("description"),
    sourceUrl: text("source_url"),
    source: varchar("source", { length: 100 }).notNull().default("MoSPI Microdata Portal"),
    accessStatus: varchar("access_status", { length: 100 }),
    metadata: json("metadata"),
    lastSyncedAt: timestamp("last_synced_at"),
  },
  (t) => ({
  config0: unique("unitdata_datasets_external_id_unique").on(t.externalId),
})
);

export const unitdataFiles = mysqlTable(
  "unitdata_files",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    datasetId: varchar("dataset_id", { length: 36 }).notNull(),
    fileName: varchar("file_name", { length: 500 }).notNull(),
    format: varchar("format", { length: 50 }),
    sizeBytes: int("size_bytes"),
    downloadUrl: text("download_url"),
    checksum: varchar("checksum", { length: 64 }),
    sourceFileId: varchar("source_file_id", { length: 500 }),
    accessStatus: varchar("access_status", { length: 100 }),
    metadata: json("metadata"),
    lastSyncedAt: timestamp("last_synced_at"),
  },
  (t) => ({
  config0: index("unitdata_files_dataset_idx").on(t.datasetId),
  config1: unique("unitdata_files_dataset_name_unique").on(t.datasetId, t.fileName),
})
);

export const unitdataSearchLogs = mysqlTable(
  "unitdata_search_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 64 }),
    query: varchar("query", { length: 255 }),
    page: int("page").notNull().default(1),
    resultCount: int("result_count").notNull().default(0),
    mode: varchar("mode", { length: 40 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("unitdata_search_logs_created_idx").on(t.createdAt),
})
);

export const unitdataAccessLogs = mysqlTable(
  "unitdata_access_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 64 }),
    role: varchar("role", { length: 40 }),
    action: varchar("action", { length: 80 }).notNull(),
    datasetId: varchar("dataset_id", { length: 255 }),
    fileId: varchar("file_id", { length: 500 }),
    status: varchar("status", { length: 40 }).notNull(),
    category: varchar("category", { length: 40 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("unitdata_access_logs_dataset_idx").on(t.datasetId),
})
);

export const unitdataDownloadLogs = mysqlTable(
  "unitdata_download_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 64 }),
    datasetId: varchar("dataset_id", { length: 255 }).notNull(),
    fileId: varchar("file_id", { length: 500 }).notNull(),
    fileName: varchar("file_name", { length: 500 }),
    status: varchar("status", { length: 40 }).notNull(),
    category: varchar("category", { length: 40 }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("unitdata_download_logs_created_idx").on(t.createdAt),
})
);

export const unitdataActivityLogs = mysqlTable(
  "unitdata_activity_logs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    userId: varchar("user_id", { length: 64 }),
    role: varchar("role", { length: 40 }),
    action: varchar("action", { length: 80 }).notNull(),
    datasetId: varchar("dataset_id", { length: 255 }),
    fileId: varchar("file_id", { length: 500 }),
    status: varchar("status", { length: 40 }),
    details: json("details"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("unitdata_activity_user_idx").on(t.userId),
})
);

export const unitdataAssignments = mysqlTable(
  "unitdata_assignments",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    trainerUserId: varchar("trainer_user_id", { length: 64 }).notNull(),
    learnerUserId: varchar("learner_user_id", { length: 64 }),
    sourceDatasetId: varchar("source_dataset_id", { length: 255 }).notNull(),
    title: varchar("title", { length: 500 }),
    tasks: json("tasks"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("unitdata_assignments_dataset_idx").on(t.sourceDatasetId),
})
);

export const dataGovInResources = mysqlTable(
  "datagovin_resources",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    resourceId: varchar("resource_id", { length: 100 }).notNull(),
    title: varchar("title", { length: 500 }).notNull(),
    sector: varchar("sector", { length: 255 }),
    orgName: varchar("org_name", { length: 255 }),
    recordCount: int("record_count"),
    fields: json("fields"),
    lastSyncedAt: timestamp("last_synced_at"),
  },
  (t) => ({
  config0: index("datagovin_resources_sector_idx").on(t.sector),
  config1: unique("datagovin_resources_resource_id_unique").on(t.resourceId),
})
);

export const dataGovInRecords = mysqlTable(
  "datagovin_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    resourceId: varchar("resource_id", { length: 100 }).notNull(),
    payload: json("payload").notNull(),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("datagovin_records_resource_idx").on(t.resourceId),
})
);

export const mospiDatasets = mysqlTable(
  "mospi_datasets",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    code: varchar("code", { length: 255 }).notNull(),
    name: varchar("name", { length: 500 }).notNull(),
    description: text("description"),
    source: varchar("source", { length: 255 }).notNull().default("MoSPI e-Sankhyiki"),
    lastSyncedAt: timestamp("last_synced_at"),
    status: varchar("status", { length: 50 }).default("ACTIVE"),
  },
  (t) => ({
  config0: unique("mospi_datasets_code_unique").on(t.code),
})
);

export const mospiDatasetSyncs = mysqlTable(
  "mospi_dataset_syncs",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    datasetId: varchar("dataset_id", { length: 36 }).notNull(),
    startedAt: timestamp("started_at").defaultNow().notNull(),
    completedAt: timestamp("completed_at"),
    status: varchar("status", { length: 20 }).notNull().default("PENDING"),
    recordsFetched: int("records_fetched").default(0),
    errorMessage: text("error_message"),
  },
  (t) => ({
  config0: index("mospi_syncs_dataset_idx").on(t.datasetId),
})
);

export const mospiStatisticalRecords = mysqlTable(
  "mospi_statistical_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().$defaultFn(() => crypto.randomUUID()),
    datasetId: varchar("dataset_id", { length: 36 }).notNull(),
    indicatorCode: varchar("indicator_code", { length: 255 }),
    indicatorName: varchar("indicator_name", { length: 500 }),
    period: varchar("period", { length: 100 }),
    geography: varchar("geography", { length: 255 }),
    category: varchar("category", { length: 255 }),
    value: decimal("value", { precision: 16, scale: 4 }),
    unit: varchar("unit", { length: 100 }),
    rawData: json("raw_data"),
    source: varchar("source", { length: 255 }).default("MoSPI e-Sankhyiki"),
    fetchedAt: timestamp("fetched_at").defaultNow().notNull(),
  },
  (t) => ({
  config0: index("mospi_records_dataset_idx").on(t.datasetId),
  config1: index("mospi_records_indicator_idx").on(t.indicatorCode),
})
);
