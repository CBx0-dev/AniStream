import {Component} from "vue";
import {ViewModel} from "vue-mvvm";
import {RouteAdapter, RouterService} from "vue-mvvm/router";
import {DialogService} from "vue-mvvm/dialog";

import ProviderView from "@views/ProviderView.vue";
import {StreamsViewModel} from "@views/StreamsView.model";
import {SettingsViewModel} from "@views/SettingsView.model";
import {SyncViewModel} from "@views/SyncView.model";

import {ToSControlModel} from "@controls/ToSControl.model";

import {ProviderService} from "@contracts/provider.contract";
import {SeriesService} from "@contracts/series.contract";
import {SettingsService} from "@contracts/settings.contract";
import {UserService} from "@contracts/user.contract";

import {ProfileModel} from "@models/profile.model";

import * as AppEnv from "@AppEnv";

export class ProviderViewModel extends ViewModel {
    public static readonly component: Component = ProviderView;
    public static readonly route: RouteAdapter = {
        path: "/provider"
    }

    private readonly routerService: RouterService;
    private readonly dialogService: DialogService;

    private readonly settingsService: SettingsService;
    private readonly providerService: ProviderService;
    private readonly seriesService: SeriesService;
    private readonly userService: UserService;

    public profileImage: string | null = this.ref(null);

    public constructor() {
        super();

        this.routerService = this.ctx.getService(RouterService);
        this.dialogService = this.ctx.getService(DialogService);

        this.settingsService = this.ctx.getService(SettingsService);
        this.providerService = this.ctx.getService(ProviderService);
        this.seriesService = this.ctx.getService(SeriesService);
        this.userService = this.ctx.getService(UserService);
    }

    protected async mounted(): Promise<void> {
        const profile: ProfileModel = await this.userService.getActiveProfile();
        this.profileImage = this.userService.getAvatarSvgOfProfile(profile);

        if (!await this.settingsService.isTosAccepted()) {
            const dialog: ToSControlModel = this.dialogService.initDialog(ToSControlModel);
            await dialog.openDialog();
            await this.runAction(dialog);
        }

    }

    public async onAniworldBtn(): Promise<void> {
        await this.providerService.setProvider(this.providerService.ANIWORLD);

        if (await this.seriesService.requiresSync()) {
            await this.routerService.navigateTo(SyncViewModel);
            return;
        }

        await this.routerService.navigateTo(StreamsViewModel)
    }

    public async onStoBtn(): Promise<void> {
        await this.providerService.setProvider(this.providerService.STO);

        if (await this.seriesService.requiresSync()) {
            await this.routerService.navigateTo(SyncViewModel);
            return;
        }
        await this.routerService.navigateTo(StreamsViewModel);
    }

    public async onFilmoBtn(): Promise<void> {
        await this.providerService.setProvider(this.providerService.FILMO);
        if (await this.seriesService.requiresSync()) {
            await this.routerService.navigateTo(SyncViewModel);
            return;
        }
        await this.routerService.navigateTo(StreamsViewModel);
    }

    public async onSettingsBtn(): Promise<void> {
        await this.routerService.navigateTo(SettingsViewModel);
    }

    public async onProfileBtn(): Promise<void> {
        if (AppEnv.isClientMode) {
            await this.userService.logout();
        }

        await this.userService.setActiveProfile(null);

        this.routerService.navigateBack();
    }
}