<template>
  <router-link :to="`/D/${idOf(mode, item)}/`" class="card bdrs-sm">
    <div class="card-box">
      <img
        v-if="image"
        class="card-img"
        :src="image.URL"
        :alt="image.Name || name"
        onerror="this.style.display='none'"
      />
    </div>
    <div class="card-content">
      <h2 class="card-title" v-text="name"></h2>
      <p class="card-text" v-if="date.start">
        <i class="ico-calendar"></i>
        <span v-text="' ' + (date.same ? date.start : date.start + ' ~ ' + date.end)"></span>
      </p>
      <p class="card-text" v-if="item.ServiceTimeInfo">
        <i class="ico-clock-time"></i>
        <span v-text="' ' + item.ServiceTimeInfo.split('；')[0]"></span>
      </p>
      <p class="card-text" v-if="fee">
        <i class="ico-ticket"></i>
        <span v-text="' ' + fee"></span>
      </p>
      <p class="card-text" v-if="address">
        <i class="ico-location-pin"></i>
        <span v-text="' ' + address"></span>
      </p>
      <p class="card-text" v-if="classes.length">
        <i class="ico-tags"></i>
        <span
          class="card-tag bdrs-sm"
          v-for="c in classes"
          :key="c"
          v-text="c"
        ></span>
      </p>
    </div>
  </router-link>
</template>

<script>
import { computed } from "vue";
import {
  idOf,
  nameOf,
  addressOf,
  classesOf,
  feeOf,
  eventDate,
} from "../format.js";

export default {
  name: "Card",
  props: { item: Object, mode: String },
  setup(props) {
    const name = computed(() => nameOf(props.mode, props.item));
    const image = computed(() => (props.item.Images || [])[0]);
    const date = computed(() => eventDate(props.item));
    const fee = computed(() => feeOf(props.item));
    const address = computed(() => addressOf(props.item));
    const classes = computed(() => classesOf(props.mode, props.item));
    return { idOf, name, image, date, fee, address, classes };
  },
};
</script>
